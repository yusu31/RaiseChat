import { expect, type Browser, type Page } from '@playwright/test'

export const PASSWORD = 'e2e-password-123456'

// 実行のたびに違う ID にして、前の実行のデータとぶつからないようにする
export const newId = (prefix: string) => `${prefix}_${Math.random().toString(36).slice(2, 8)}`

/** 画面から登録する。登録するとそのままログインした状態になる */
export async function signUp(browser: Browser, loginId: string, viewport?: { width: number; height: number }) {
  const context = await browser.newContext({ baseURL: 'http://localhost:5173', viewport })
  const page = await context.newPage()
  await page.goto('/register')
  await page.getByLabel(/ユーザーID/).fill(loginId)
  await page.getByLabel(/パスワード/).fill(PASSWORD)
  await page.getByRole('button', { name: '登録する' }).click()
  await expect(page.getByRole('heading', { name: 'まだワークスペースがありません' })).toBeVisible()
  return page
}

/** 画面を経由せず API で準備する（画面の操作そのものは main-flow.spec.ts が確かめる） */
export async function api<T>(page: Page, method: string, path: string, data?: unknown): Promise<T> {
  const token = (await page.context().cookies()).find((c) => c.name === 'XSRF-TOKEN')?.value ?? ''
  const res = await page.request.fetch(path, { method, data, headers: { 'X-XSRF-TOKEN': token } })
  expect(res.ok(), `${method} ${path} → ${res.status()}`).toBeTruthy()
  const text = await res.text()
  return (text ? JSON.parse(text) : undefined) as T
}

export async function workspaceWithChannel(owner: Page, memberIds: string[] = []) {
  const ws = await api<{ id: number }>(owner, 'POST', '/api/workspaces', { name: 'E2E' })
  for (const loginId of memberIds) await api(owner, 'POST', `/api/workspaces/${ws.id}/members`, { loginId })
  const channel = await api<{ id: number }>(owner, 'POST', `/api/workspaces/${ws.id}/channels`, {
    name: '雑談',
    visibility: 'PUBLIC',
  })
  return { wsId: ws.id, channelId: channel.id, path: `/w/${ws.id}/c/${channel.id}` }
}
