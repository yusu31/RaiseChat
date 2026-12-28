import { test, expect, type Browser, type Page } from '@playwright/test'
import { api, newId, signUp } from '../fixtures/users'

// 説明資料（docs/guide.html）の画面の写真を撮る。出力: docs/guide/*.png
// 撮り直し: e2e/ で npx playwright test -c playwright.demo.config.ts shots
// 画面なしの軽量版のブラウザは通知を「拒否」と返し、写真に「ブロックされています」の帯が出るので、通常版で許可して撮る
test.use({ channel: 'chromium', permissions: ['notifications'] })

const SIZE = { width: 1280, height: 800 }
const OUT = '../docs/guide'

type Person = { page: Page; loginId: string }

async function person(browser: Browser, prefix: string, displayName: string, statusText = ''): Promise<Person> {
  const loginId = newId(prefix)
  const page = await signUp(browser, loginId, SIZE)
  await api(page, 'PATCH', '/api/me/profile', { displayName, statusText })
  return { page, loginId }
}

const post = (p: Person, channelId: number, body: string, parentId?: number) =>
  api<{ id: number }>(p.page, 'POST', `/api/channels/${channelId}/messages`, parentId ? { body, parentId } : { body })

const react = (p: Person, messageId: number, emoji: string) =>
  api(p.page, 'PUT', `/api/messages/${messageId}/reactions/${encodeURIComponent(emoji)}`)

const shot = (page: Page, name: string) => page.screenshot({ path: `${OUT}/${name}.png` })

test('説明資料の写真', async ({ browser }) => {
  test.setTimeout(180_000)

  // 登録前の 2 画面
  const guest = await (await browser.newContext({ baseURL: 'http://localhost:5173', viewport: SIZE })).newPage()
  await guest.goto('/login')
  await expect(guest.getByRole('button', { name: 'ログイン' })).toBeVisible()
  await shot(guest, 's01-login')
  await guest.goto('/register')
  await expect(guest.getByRole('button', { name: '登録する' })).toBeVisible()
  await shot(guest, 's02-register')

  const sato = await person(browser, 'sato', '佐藤（顧問）', '🏀 土曜は練習試合')
  await expect(sato.page.getByRole('heading', { name: 'まだワークスペースがありません' })).toBeVisible()
  await shot(sato.page, 's03-empty')

  const kato = await person(browser, 'kato', '加藤（主将）')
  const tanaka = await person(browser, 'tanaka', '田中（マネージャー）', '📋 備品の係')

  // ワークスペース・チャンネル・会話を API で用意する（画面の操作そのものは E2E が確かめる）
  const ws = await api<{ id: number }>(sato.page, 'POST', '/api/workspaces', { name: 'バスケ部' })
  for (const p of [kato, tanaka]) await api(sato.page, 'POST', `/api/workspaces/${ws.id}/members`, { loginId: p.loginId })
  const channel = async (name: string, visibility: 'PUBLIC' | 'PRIVATE') =>
    (await api<{ id: number }>(sato.page, 'POST', `/api/workspaces/${ws.id}/channels`, { name, visibility })).id
  const notice = await channel('連絡', 'PUBLIC')
  const chat = await channel('雑談', 'PUBLIC')
  await channel('試合の記録', 'PUBLIC')
  await channel('顧問会議', 'PRIVATE')
  for (const p of [kato, tanaka]) {
    await api(p.page, 'PUT', `/api/channels/${notice}/membership`)
    await api(p.page, 'PUT', `/api/channels/${chat}/membership`)
  }

  const plan = await post(
    sato,
    notice,
    '**今週の練習予定**\n- 水曜 16:00〜 体育館\n- 土曜 9:00〜 練習試合（北高）\n\n> 雨でも実施します',
  )
  await post(kato, notice, `@${sato.loginId} 了解です。土曜の集合は正門でいいですか？`)
  await post(sato, notice, 'はい、**8:40 に正門**でお願いします')
  await post(tanaka, notice, 'ビブスとボールは私が持っていきます')
  await post(kato, notice, '体育館の鍵は職員室で借りておきます', plan.id)
  await post(tanaka, notice, 'ありがとうございます！ 救急箱も持っていきます', plan.id)
  await react(kato, plan.id, '👍')
  await react(tanaka, plan.id, '👍')
  await react(tanaka, plan.id, '🎉')
  const dm = await api<{ channelId: number }>(sato.page, 'POST', `/api/workspaces/${ws.id}/dms`, { loginId: kato.loginId })
  await post(sato, dm.channelId, '試合のメンバー表、明日までに相談させてください')
  await post(kato, dm.channelId, 'わかりました。放課後に職員室へ行きます')

  // オーナー（佐藤）の画面で撮る。雑談は未読の数が出るように、開く前に届ける
  const page = sato.page
  await page.goto(`/w/${ws.id}/c/${notice}`)
  await expect(page.getByText('8:40 に正門')).toBeVisible()
  await post(tanaka, chat, '週末の試合、楽しみですね')
  await post(kato, chat, '北高は去年の地区大会で負けた相手です')
  await expect(page.getByRole('link', { name: /雑談/ })).toContainText('2')
  await shot(page, 's04-channel')

  await page.getByRole('button', { name: '返信 2 件' }).click()
  await expect(page.getByRole('region', { name: 'スレッド' }).getByText('救急箱')).toBeVisible()
  await shot(page, 's05-thread')

  await page.goto(`/w/${ws.id}/browse`)
  await expect(page.getByText('試合の記録').last()).toBeVisible()
  await shot(page, 's06-browse')

  await page.goto(`/w/${ws.id}/members`)
  await expect(page.getByText(`@${tanaka.loginId}`)).toBeVisible()
  await shot(page, 's07-members')

  await page.getByRole('searchbox', { name: 'メッセージを検索' }).fill('練習')
  await page.getByRole('searchbox', { name: 'メッセージを検索' }).press('Enter')
  await expect(page.getByText(/「練習」の検索結果/)).toBeVisible()
  await shot(page, 's08-search')

  await page.goto('/profile')
  await expect(page.getByRole('button', { name: /保存/ }).first()).toBeVisible()
  await shot(page, 's09-profile')

  await page.goto(`/w/${ws.id}/c/${dm.channelId}`)
  await expect(page.getByText('放課後に職員室へ')).toBeVisible()
  await shot(page, 's04-dm')

  // スマホの幅（360px）
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto(`/w/${ws.id}/c/${notice}`)
  await expect(page.getByText('8:40 に正門')).toBeVisible()
  await shot(page, 'mobile-channel')
})
