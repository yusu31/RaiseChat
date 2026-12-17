import { expect, test } from '@playwright/test'
import { api, newId, signUp, workspaceWithChannel } from '../fixtures/users'

test('非公開チャンネルは、参加していない人の一覧にも URL の直打ちでも出ない', async ({ browser }) => {
  const memberId = newId('e2eb')
  const member = await signUp(browser, memberId)
  const owner = await signUp(browser, newId('e2ea'))
  const { wsId, path } = await workspaceWithChannel(owner, [memberId])
  const secret = await api<{ id: number }>(owner, 'POST', `/api/workspaces/${wsId}/channels`, {
    name: '秘密の相談',
    visibility: 'PRIVATE',
  })
  await api(owner, 'POST', `/api/channels/${secret.id}/messages`, { body: '非公開の中身' })

  await member.goto(`/w/${wsId}/browse`)
  // 一覧が出たことを確かめてから、「出ない」ことを見る
  await expect(member.getByRole('button', { name: '参加する' })).toBeVisible()
  await expect(member.getByText('秘密の相談')).toHaveCount(0)

  const refused = member.waitForResponse((r) => r.url().includes(`/api/workspaces/${wsId}/channels`))
  await member.goto(`/w/${wsId}/c/${secret.id}`)
  await refused
  await expect(member.getByText('読み込み中…')).toHaveCount(0)
  await expect(member.getByText('非公開の中身')).toHaveCount(0)
  const res = await member.request.get(`/api/channels/${secret.id}/messages`)
  expect(res.status()).toBe(404)
  // 公開チャンネルでも、参加する前は読めない
  expect((await member.request.get(`/api/channels/${path.split('/').pop()}/messages`)).status()).toBe(403)
})

test('投稿に書いた HTML とスクリプトは実行されない（P-13）', async ({ browser }) => {
  const owner = await signUp(browser, newId('e2ea'))
  const { channelId, path } = await workspaceWithChannel(owner)
  const body = [
    '目印の本文',
    '<script>window.__xss = 1</script>',
    '<img src="x" onerror="window.__xss = 2">',
    '[押す](javascript:window.__xss=3)',
    '![画像](https://example.invalid/track.png)',
  ].join('\n\n')
  await api(owner, 'POST', `/api/channels/${channelId}/messages`, { body })

  const outside: string[] = []
  owner.on('request', (r) => {
    if (!r.url().startsWith('http://localhost:5173')) outside.push(r.url())
  })
  await owner.goto(path)
  const log = owner.getByRole('main').or(owner.locator('.main'))
  await expect(log.getByText('目印の本文')).toBeVisible()
  await log.getByText('押す').click()
  await owner.waitForLoadState('networkidle')

  expect(await owner.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined()
  await expect(owner.locator('.main script, .main img[onerror], .main a[href^="javascript:"]')).toHaveCount(0)
  // 本文の画像で、外のサーバーに読み込みが飛ばない
  expect(outside).toEqual([])
})
