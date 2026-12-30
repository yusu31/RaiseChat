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
