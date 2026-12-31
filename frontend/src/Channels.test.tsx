import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App.tsx'

vi.mock('./realtime.ts', () => ({ connectRealtime: () => ({ setChannels: () => {}, close: () => {}, typing: () => {} }) }))

const me = { loginId: 'yamada', displayName: '山田', statusText: null, hasAvatar: false }
type Ch = { id: number; name: string; kind: 'PUBLIC' | 'PRIVATE' }
let isOwner = true
let all: Ch[] = []
let joined: number[] = []
let participants: string[] = []
let sent: string[] = []
let failWith: string | null = null

const person = (loginId: string) => ({ loginId, displayName: loginId, statusText: null, hasAvatar: false })

beforeEach(() => {
  isOwner = true
  all = [
    { id: 10, name: '雑談', kind: 'PUBLIC' },
    { id: 11, name: '秘密', kind: 'PRIVATE' },
    { id: 12, name: 'お知らせ', kind: 'PUBLIC' },
  ]
  joined = [10, 11]
  participants = ['yamada']
  sent = []
  failWith = null
  document.cookie = 'XSRF-TOKEN=token-1'
  vi.stubGlobal('fetch', (path: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET'
    const reply = (status: number, data?: unknown) =>
      Promise.resolve(new Response(data ? JSON.stringify(data) : null, { status }))
    if (path.endsWith('/unread')) return Promise.resolve(new Response('[]'))
    if (path.endsWith('/read')) return Promise.resolve(new Response(null, { status: 204 }))
    if (method !== 'GET') sent.push(`${method} ${path} ${typeof init.body === 'string' ? init.body : ''}`.trim())
    if (path === '/api/me') return reply(200, me)
    if (path === '/api/workspaces') return reply(200, [{ id: 1, name: '開発チーム', isOwner }])
    if (failWith && method !== 'GET') return reply(409, { detail: failWith })
    if (path === '/api/workspaces/1/members') return reply(200, [person('yamada'), person('sato')])
    if (path === '/api/workspaces/1/dms') return reply(200, [])
    if (path === '/api/workspaces/1/public-channels')
      return reply(
        200,
        all
          .filter((c) => c.kind === 'PUBLIC')
          .map((c) => ({ id: c.id, name: c.name, memberCount: 2, joined: joined.includes(c.id) })),
      )
    if (path === '/api/workspaces/1/channels') {
      if (method === 'GET') return reply(200, all.filter((c) => joined.includes(c.id)))
      const body = JSON.parse(init.body as string) as { name: string; visibility: Ch['kind'] }
      const created = { id: 13, name: body.name, kind: body.visibility }
      all.push(created)
      joined.push(13)
      return reply(201, created)
    }
    const [, id, rest] = /^\/api\/channels\/(\d+)(.*)$/.exec(path)!
    const channelId = Number(id)
    if (rest === '/messages') return reply(200, [])
    if (rest === '' && method === 'DELETE') {
      all = all.filter((c) => c.id !== channelId)
      return reply(204)
    }
    if (rest === '/membership') {
      joined = method === 'PUT' ? [...joined, channelId] : joined.filter((j) => j !== channelId)
      return reply(204)
    }
    if (method === 'POST') {
      participants.push((JSON.parse(init.body as string) as { loginId: string }).loginId)
      return reply(201)
    }
    return reply(200, participants.map(person))
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const open = (path = '/w/1') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )

const heading = (name: string) => screen.findByRole('heading', { name })
const side = () => within(screen.getByRole('complementary'))

test('最初の参加チャンネルを開き、左の一覧には参加している物が出る', async () => {
  open()
  expect(await heading('# 雑談')).toBeTruthy()
  expect(side().getByRole('link', { name: '🔒 秘密' })).toBeTruthy()
  expect(side().queryByRole('link', { name: '# お知らせ' })).toBeNull()
  fireEvent.click(side().getByRole('link', { name: '🔒 秘密' }))
  const title = await heading('🔒 秘密')
  // 目に見える記号は線のアイコン。文字の 🔒 は読み上げだけ
  expect(title.querySelector('svg')).toBeTruthy()
  expect(title.querySelector('.sr-only')?.textContent).toBe('🔒')
})

test('公開チャンネルを探して参加し、開いて退出できる', async () => {
  open()
  await heading('# 雑談')
  fireEvent.click(side().getByRole('link', { name: '公開チャンネルを探す' }))
  const item = (await screen.findByText('# お知らせ')).closest('li')!
  expect(item.textContent).toContain('2 人')
  fireEvent.click(within(item).getByRole('button', { name: '参加する' }))
  fireEvent.click(await side().findByRole('link', { name: '# お知らせ' }))
  expect(await heading('# お知らせ')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: '退出する' }))
  expect(await heading('# 雑談')).toBeTruthy()
  expect(side().queryByRole('link', { name: '# お知らせ' })).toBeNull()
  expect(sent).toEqual(['PUT /api/channels/12/membership', 'DELETE /api/channels/12/membership'])
})

test('オーナーはチャンネルを追加すると、そのチャンネルに移る', async () => {
  open()
  await heading('# 雑談')
  fireEvent.click(side().getByRole('button', { name: '＋ チャンネルを追加' }))
  const dialog = screen.getByRole('dialog')
  fireEvent.change(within(dialog).getByLabelText(/名前/), { target: { value: '開発' } })
  fireEvent.click(within(dialog).getByLabelText(/非公開/))
  fireEvent.click(within(dialog).getByRole('button', { name: '追加' }))
  expect(await heading('🔒 開発')).toBeTruthy()
  expect(sent).toEqual(['POST /api/workspaces/1/channels {"name":"開発","visibility":"PRIVATE"}'])
})

test('削除は確かめてから送る', async () => {
  open()
  await heading('# 雑談')
  fireEvent.click(screen.getByRole('button', { name: 'チャンネルを削除' }))
  expect(sent).toEqual([])
  const dialog = screen.getByRole('dialog', { name: '「雑談」を削除しますか' })
  fireEvent.click(within(dialog).getByRole('button', { name: '削除する' }))
  expect(await heading('🔒 秘密')).toBeTruthy()
  expect(sent).toEqual(['DELETE /api/channels/10'])
})

test('上の操作の退出と削除は枠だけにし、塗りの危険色は確かめの窓の中だけにする（#108）', async () => {
  open()
  await heading('# 雑談')
  expect(screen.getByRole('button', { name: '退出する' }).className).toContain('ghost')
  const remove = screen.getByRole('button', { name: 'チャンネルを削除' })
  expect(remove.className).toContain('ghost')
  fireEvent.click(remove)
  const dialog = screen.getByRole('dialog', { name: '「雑談」を削除しますか' })
  expect(within(dialog).getByRole('button', { name: '削除する' }).className).not.toContain('ghost')
  expect(within(dialog).getByRole('button', { name: 'やめる' }).className).toContain('ghost')
})

test('非公開への招待は、まだ入っていないメンバーから選ぶ', async () => {
  open('/w/1/c/11')
  await heading('🔒 秘密')
  expect(screen.queryByRole('button', { name: '退出する' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: '招待する' }))
  const dialog = screen.getByRole('dialog')
  const select = await within(dialog).findByLabelText<HTMLSelectElement>('招待する人')
  expect([...select.options].map((o) => o.value)).toEqual(['', 'sato'])
  fireEvent.change(select, { target: { value: 'sato' } })
  fireEvent.click(within(dialog).getByRole('button', { name: '招待' }))
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(sent).toEqual(['POST /api/channels/11/members {"loginId":"sato"}'])
})

test('失敗したら窓の中に理由を出す', async () => {
  open()
  await heading('# 雑談')
  fireEvent.click(side().getByRole('button', { name: '＋ チャンネルを追加' }))
  failWith = '追加できません'
  const dialog = screen.getByRole('dialog')
  fireEvent.change(within(dialog).getByLabelText(/名前/), { target: { value: 'a' } })
  fireEvent.click(within(dialog).getByRole('button', { name: '追加' }))
  expect((await within(dialog).findByRole('alert')).textContent).toBe('追加できません')
})

test('オーナーでなければ、追加・削除・招待を出さない', async () => {
  isOwner = false
  open('/w/1/c/11')
  await heading('🔒 秘密')
  for (const name of ['＋ チャンネルを追加', 'チャンネルを削除', '招待する']) {
    expect(screen.queryByRole('button', { name })).toBeNull()
  }
})

test('見られないチャンネルの番号は、理由を出して入れる場所へ移る', async () => {
  open('/w/1/c/999')
  expect(await heading('# 雑談')).toBeTruthy()
  expect(screen.getByRole('status').textContent).toBe('この場所は見られなくなりました')
})
