import { expect, test, type Page, type WebSocketRoute } from '@playwright/test'
import { api, newId, signUp, workspaceWithChannel } from '../fixtures/users'

const LOST = '接続が切れました。つなぎ直しています…'

/** 本物のサーバーにつないだまま、途中で切れるようにする */
async function breakable(page: Page) {
  const open: WebSocketRoute[] = []
  let down = false
  await page.routeWebSocket(/\/ws$/, (ws) => {
    if (down) return void ws.close()
    ws.connectToServer()
    open.push(ws)
  })
  return {
    cut: async () => {
      down = true
      await Promise.all(open.splice(0).map((ws) => ws.close()))
    },
    restore: () => (down = false),
  }
}

test('接続が切れると知らせが出て、戻ると消え、切れていた間の投稿が出る', async ({ browser }) => {
  const owner = await signUp(browser, newId('e2er'))
  const { channelId, path } = await workspaceWithChannel(owner)
  const line = await breakable(owner)
  await owner.goto(path)
  await expect(owner.getByText('まだメッセージがありません')).toBeVisible()

  await line.cut()
  await expect(owner.getByText(LOST)).toBeVisible()
  await api(owner, 'POST', `/api/channels/${channelId}/messages`, { body: '切れている間の投稿' })
  await expect(owner.getByText('切れている間の投稿')).toHaveCount(0)

  line.restore()
  await expect(owner.getByText('切れている間の投稿')).toBeVisible({ timeout: 20_000 })
  await expect(owner.getByText(LOST)).toHaveCount(0)
})

test('接続が切れたときにログインも消えていたら、理由を出してログイン画面へ移る', async ({ browser }) => {
  const owner = await signUp(browser, newId('e2es'))
  const { path } = await workspaceWithChannel(owner)
  const line = await breakable(owner)
  await owner.goto(path)
  await expect(owner.getByText('まだメッセージがありません')).toBeVisible()

  // サーバーが再起動してログインを忘れたのと同じ状態にする
  await owner.context().clearCookies({ name: 'JSESSIONID' })
  await line.cut()
  await expect(owner.getByText('ログインが切れました。もう一度ログインしてください')).toBeVisible()
  await expect(owner).toHaveURL(/\/login$/)
})

test('相手が画面を開くとオンライン、閉じるとオフラインに、読み込み直さずに変わる', async ({ browser }) => {
  const memberId = newId('e2ep')
  const owner = await signUp(browser, newId('e2eo'))
  const member = await signUp(browser, memberId)
  const { wsId, path } = await workspaceWithChannel(owner, [memberId])
  // 招待の前から開いていた画面は、いったん閉じる
  await member.goto('about:blank')
  await owner.goto(`/w/${wsId}/members`)
  const row = owner.getByRole('listitem').filter({ hasText: `@${memberId}` })
  await expect(row.getByText('オフライン')).toBeAttached({ timeout: 10_000 })

  await member.goto(`/w/${wsId}`)
  await expect(row.getByText('オンライン')).toBeAttached()

  // タブが 2 つなら、1 つ閉じてもオンラインのまま
  const second = await member.context().newPage()
  await second.goto(path.replace(/\/c\/.*/, '/members'))
  await expect(second.getByText(`@${memberId}`)).toBeVisible()
  await second.close()
  await owner.waitForTimeout(6000)
  await expect(row.getByText('オンライン')).toBeAttached()

  await member.close()
  await expect(row.getByText('オフライン')).toBeAttached({ timeout: 10_000 })
})

test('入力中が相手にだけ出て、送ると消え、やめても数秒で消える', async ({ browser }) => {
  const memberId = newId('e2et')
  const ownerId = newId('e2eu')
  const owner = await signUp(browser, ownerId)
  const member = await signUp(browser, memberId)
  const { channelId, path } = await workspaceWithChannel(owner, [memberId])
  await api(member, 'PUT', `/api/channels/${channelId}/membership`)
  await owner.goto(path)
  await member.goto(path)
  await expect(member.getByText('まだメッセージがありません')).toBeVisible()
  const box = owner.getByLabel('メッセージ', { exact: true })
  const note = member.getByText(`${ownerId} が入力中…`)

  // 購読が済む前に打った分は届かないので、出るまで打つ
  await expect(async () => {
    await box.pressSequentially('あ')
    await expect(note).toBeVisible({ timeout: 1000 })
  }).toPass({ timeout: 15_000 })
  await expect(owner.getByText(/が入力中…/)).toHaveCount(0)

  await box.press('Enter')
  await expect(member.getByText(/^あ+$/)).toBeVisible()
  await expect(note).toHaveCount(0)

  // 送った直後は間引かれることがあるので、少し空けてから打つ
  await owner.waitForTimeout(2500)
  await box.fill('書きかけ')
  await expect(note).toBeVisible()
  await expect(note).toHaveCount(0, { timeout: 7000 })
  await expect(member.getByText('書きかけ')).toHaveCount(0)
})
