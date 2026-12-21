import { test, expect, type Page } from '@playwright/test'
import { api, newId, signUp } from '../fixtures/users'

// 録るのはオーナーの画面。相手の操作は見えない別の画面で行い、再読み込みなしで届く所を見せる。
// 出力: docs/demo/demo.webm。順番は docs/delivery.md §4 と同じにする
const SIZE = { width: 1280, height: 720 }

test('デモ', async ({ browser }) => {
  const pause = (page: Page, ms = 1500) => page.waitForTimeout(ms)
  const member = await signUp(browser, newId('hanako'))
  const memberId = (await api<{ loginId: string }>(member, 'GET', '/api/me')).loginId
  const ownerId = newId('taro')

  const context = await browser.newContext({
    baseURL: 'http://localhost:5173',
    viewport: SIZE,
    recordVideo: { dir: 'results/demo', size: SIZE },
  })
  const owner = await context.newPage()
  // 画面の下に、いま何を見せているかを出す
  const caption = (text: string) =>
    owner.evaluate((t) => {
      let box = document.getElementById('demo-caption')
      if (!box) {
        box = document.body.appendChild(document.createElement('div'))
        box.id = 'demo-caption'
        box.style.cssText =
          'position:fixed;left:50%;top:8px;transform:translateX(-50%);z-index:9999;background:#111c;color:#fff;padding:6px 16px;border-radius:999px;font-size:15px;pointer-events:none'
      }
      box.textContent = t
    }, text)

  await owner.goto('/register')
  await caption('1. ユーザーID とパスワードで登録する')
  await owner.getByLabel(/ユーザーID/).fill(ownerId)
  await owner.getByLabel(/パスワード/).fill('demo-password-123456')
  await pause(owner)
  await owner.getByRole('button', { name: '登録する' }).click()

  await owner.getByRole('button', { name: 'ワークスペースを作る' }).click()
  await caption('2. ワークスペースとチャンネルを作る')
  await owner.getByRole('dialog').getByLabel(/名前/).fill('バスケ部')
  await pause(owner, 800)
  await owner.getByRole('dialog').getByRole('button', { name: '作る' }).click()
  await owner.getByRole('button', { name: '＋ チャンネルを追加' }).click()
  await owner.getByRole('dialog').getByLabel(/名前/).fill('連絡')
  await pause(owner, 800)
  await owner.getByRole('dialog').getByRole('button', { name: '追加' }).click()
  await expect(owner.getByRole('link', { name: /連絡/ })).toBeVisible()

  await caption('3. ユーザーID を指定してメンバーを招待する')
  await owner.getByRole('link', { name: 'メンバー', exact: true }).click()
  await owner.getByRole('button', { name: '招待する' }).click()
  await owner.getByRole('dialog').getByLabel('相手のユーザーID').fill(memberId)
  await pause(owner, 800)
  await owner.getByRole('dialog').getByRole('button', { name: '招待' }).click()
  await expect(owner.getByText(`@${memberId}`)).toBeVisible()
  await pause(owner)

  // 相手（録画しない画面）も同じチャンネルに入る
  await member.reload()
  await member.getByRole('link', { name: '公開チャンネルを探す' }).first().click()
  await member.getByRole('button', { name: '参加する' }).click()
  await member.getByRole('link', { name: /連絡/ }).click()

  await owner.getByRole('link', { name: /連絡/ }).click()
  await caption('4. 投稿する（マークダウンが使える）')
  await owner.locator('textarea').fill('**明日の練習**は 9 時からです\n- 体育館\n- 飲み物を持参')
  await pause(owner)
  await owner.locator('textarea').press('Enter')
  await pause(owner)

  await caption('5. 相手の返事が、再読み込みなしで届く')
  await member.locator('textarea').fill(`@${ownerId} 了解です`)
  await member.locator('textarea').press('Enter')
  await expect(owner.getByText('了解です')).toBeVisible()
  await pause(owner, 2500)

  // 添付に使う画像は、画面の左上を切り抜いて作る
  const png = await member.screenshot({ clip: { x: 0, y: 0, width: 320, height: 180 } })
  await caption('6. 画像を添付する')
  await owner.getByLabel('ファイルを添付').setInputFiles({ name: 'map.png', mimeType: 'image/png', buffer: png })
  await pause(owner, 800)
  await owner.locator('textarea').press('Enter')
  await expect(owner.getByRole('img', { name: /map/ })).toBeVisible()
  await pause(owner)

  await caption('7. スレッドの返信とリアクション')
  await member.getByRole('button', { name: '返信', exact: true }).first().click()
  const reply = member.getByRole('region', { name: 'スレッド' }).locator('textarea')
  await reply.fill('体育館の鍵は開けておきます')
  await reply.press('Enter')
  await owner.getByRole('button', { name: '返信 1 件' }).click()
  await pause(owner, 2000)
  await owner.getByRole('region', { name: 'スレッド' }).getByRole('button', { name: '閉じる' }).click()
  await owner.getByRole('button', { name: '👍' }).first().click()
  await pause(owner)

  await caption('8. 検索する')
  await owner.getByRole('searchbox', { name: 'メッセージを検索' }).fill('練習')
  await owner.getByRole('searchbox', { name: 'メッセージを検索' }).press('Enter')
  await expect(owner.getByText('「練習」の検索結果 1 件')).toBeVisible()
  await pause(owner, 2500)

  await caption('9. ダイレクトメッセージを送る')
  await owner.getByRole('button', { name: '＋ DM を始める' }).click()
  await owner.getByRole('dialog').getByLabel('相手').selectOption(memberId)
  await owner.getByRole('dialog').getByRole('button', { name: '始める' }).click()
  await expect(owner.locator('textarea')).toBeVisible()
  await owner.locator('textarea').fill('あとで少し相談させてください')
  await pause(owner, 800)
  await owner.locator('textarea').press('Enter')
  await pause(owner, 2000)

  await caption('10. メンバーを退出させる（相手は見られなくなる）')
  await owner.getByRole('link', { name: 'メンバー', exact: true }).click()
  await owner.getByRole('button', { name: '退出させる' }).click()
  await pause(owner)
  await owner.getByRole('dialog').getByRole('button', { name: '退出させる' }).click()
  await pause(owner, 2500)

  const video = owner.video()!
  await context.close()
  await video.saveAs('../docs/demo/demo.webm')
})
