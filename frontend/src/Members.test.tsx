import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App.tsx'

vi.mock('./realtime.ts', () => ({ connectRealtime: () => ({ setChannels: () => {}, close: () => {}, typing: () => {} }) }))

const me = { loginId: 'yamada', displayName: '山田', statusText: null, hasAvatar: false }
let isOwner = true
let lost = false
let failWith: string | null = null
let sent: string[] = []
let members: { loginId: string; displayName: string; statusText: string | null; hasAvatar: boolean; role: string }[] =
  []

const person = (loginId: string, displayName: string, role: string, statusText: string | null = null) => ({
  loginId,
  displayName,
  statusText,
  hasAvatar: false,
  role,
})

beforeEach(() => {
  isOwner = true
  lost = false
  failWith = null
  sent = []
  members = [person('yamada', '山田', 'OWNER'), person('sato', '佐藤', 'MEMBER', '作業中')]
  document.cookie = 'XSRF-TOKEN=token-1'
  vi.stubGlobal('fetch', (path: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET'
    const reply = (status: number, data?: unknown) =>
      Promise.resolve(new Response(data ? JSON.stringify(data) : null, { status }))
    if (path === '/api/me') return reply(200, me)
    if (path === '/api/workspaces') return reply(200, lost ? [] : [{ id: 1, name: '開発チーム', isOwner }])
    if (path.endsWith('/channels')) return reply(200, [])
    if (method !== 'GET') sent.push(`${method} ${path} ${typeof init.body === 'string' ? init.body : ''}`.trim())
    if (failWith) return reply(409, { detail: failWith })
    if (method === 'POST') {
      members = [...members, person('tanaka', '田中', 'MEMBER')]
      return reply(201)
    }
    if (method === 'DELETE') {
      members = members.filter((m) => !path.endsWith(`/${m.loginId}`))
      return reply(204)
    }
    return lost ? reply(404, { detail: 'この場所は見られません' }) : reply(200, members)
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const open = (path = '/w/1/members') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )

const row = async (loginId: string) => (await screen.findByText(`@${loginId}`)).closest('li')!

test('左の一覧から開くと、表示名・ステータス・役割が出る', async () => {
  open('/w/1')
  fireEvent.click(await screen.findByRole('link', { name: 'メンバー' }))
  const sato = await row('sato')
  expect(sato.textContent).toContain('佐藤')
  expect(sato.textContent).toContain('作業中')
  expect(sato.textContent).toContain('メンバー')
  expect((await row('yamada')).textContent).toContain('オーナー')
})

test('オーナーでなければ、招待と退出のボタンを出さない', async () => {
  isOwner = false
  open()
  await row('sato')
  expect(screen.queryByRole('button', { name: '招待する' })).toBeNull()
  expect(screen.queryByRole('button', { name: '退出させる' })).toBeNull()
})

test('行の「退出させる」は枠だけにし、塗りは確かめの窓の中だけにする（#108）', async () => {
  open()
  const kick = within(await row('sato')).getByRole('button', { name: '退出させる' })
  expect(kick.className).toContain('ghost')
  fireEvent.click(kick)
  const confirm = within(screen.getByRole('dialog')).getByRole('button', { name: '退出させる' })
  expect(confirm.className).not.toContain('ghost')
})

test('招待すると一覧に出る', async () => {
  open()
  fireEvent.click(await screen.findByRole('button', { name: '招待する' }))
  const dialog = screen.getByRole('dialog')
  fireEvent.change(within(dialog).getByLabelText(/ユーザーID/), { target: { value: 'tanaka' } })
  fireEvent.click(within(dialog).getByRole('button', { name: '招待' }))
  expect(await row('tanaka')).toBeTruthy()
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(sent).toEqual(['POST /api/workspaces/1/members {"loginId":"tanaka"}'])
})

test('招待できなければ、窓の中に理由を出す', async () => {
  open()
  fireEvent.click(await screen.findByRole('button', { name: '招待する' }))
  failWith = 'すでにメンバーです'
  const dialog = screen.getByRole('dialog')
  fireEvent.change(within(dialog).getByLabelText(/ユーザーID/), { target: { value: 'sato' } })
  fireEvent.click(within(dialog).getByRole('button', { name: '招待' }))
  expect((await within(dialog).findByRole('alert')).textContent).toBe('すでにメンバーです')
})

test('退出は確かめてから送る。自分の行には出さない', async () => {
  open()
  expect(within(await row('yamada')).queryByRole('button')).toBeNull()
  fireEvent.click(within(await row('sato')).getByRole('button', { name: '退出させる' }))
  expect(sent).toEqual([])
  const dialog = screen.getByRole('dialog', { name: '佐藤さんを退出させますか' })
  fireEvent.click(within(dialog).getByRole('button', { name: '退出させる' }))
  await vi.waitFor(() => expect(screen.queryByText('@sato')).toBeNull())
  expect(sent).toEqual(['DELETE /api/workspaces/1/members/sato'])
})

test('入れなくなっていたら、理由を出して入れる場所へ移る', async () => {
  open('/w/1')
  await screen.findByRole('heading', { name: '開発チーム' })
  lost = true
  fireEvent.click(screen.getByRole('link', { name: 'メンバー' }))
  expect((await screen.findByRole('status')).textContent).toBe('この場所は見られなくなりました')
  expect(screen.getByRole('heading', { name: 'まだワークスペースがありません' })).toBeTruthy()
})
