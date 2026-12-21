import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App.tsx'
import type { Dm, Message } from './api.ts'
import type { RealtimeEvent } from './realtime.ts'

let emit: (event: RealtimeEvent) => void
let subscribed: number[] = []
vi.mock('./realtime.ts', () => ({
  connectRealtime: (onEvent: (event: RealtimeEvent) => void) => {
    emit = onEvent
    return { setChannels: (ids: number[]) => (subscribed = ids), close: () => {} }
  },
}))

const me = { loginId: 'yamada', displayName: '山田', statusText: null, hasAvatar: false }
const member = (loginId: string, displayName: string) => ({
  loginId,
  displayName,
  statusText: null,
  hasAvatar: false,
  role: 'MEMBER',
})
let dms: Dm[] = []
let sent: string[] = []

const post: Message = {
  id: 1,
  channelId: 20,
  author: { loginId: 'sato', displayName: '佐藤', hasAvatar: false },
  body: 'DM の本文',
  createdAt: '2026-12-17T03:00:00Z',
  editedAt: null,
  parentId: null,
  replyCount: 1,
  reactions: [{ emoji: '👍', users: ['sato'] }],
  mentions: [],
  attachments: [],
}

const dm = (left: boolean): Dm => ({ channelId: 20, loginId: 'sato', displayName: '佐藤', hasAvatar: false, left })

let suzukiAvatar = false

beforeEach(() => {
  suzukiAvatar = false
  dms = []
  sent = []
  document.cookie = 'XSRF-TOKEN=token-1'
  vi.stubGlobal('fetch', (path: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET'
    const reply = (status: number, data?: unknown) =>
      Promise.resolve(new Response(data ? JSON.stringify(data) : null, { status }))
    if (path.endsWith('/unread')) return Promise.resolve(new Response('[]'))
    if (path.endsWith('/read')) return Promise.resolve(new Response(null, { status: 204 }))
    if (path === '/api/me') return reply(200, me)
    if (path === '/api/workspaces') return reply(200, [{ id: 1, name: '開発チーム', isOwner: true }])
    if (path === '/api/workspaces/1/channels') return reply(200, [{ id: 10, name: '雑談', kind: 'PUBLIC' }])
    if (path === '/api/workspaces/1/members') return reply(200, [member('yamada', '山田'), { ...member('suzuki', '鈴木'), hasAvatar: suzukiAvatar }])
    if (path === '/api/workspaces/1/dms') {
      if (method === 'GET') return reply(200, dms)
      sent.push(`${method} ${path} ${init.body as string}`)
      dms = [{ channelId: 30, loginId: 'suzuki', displayName: '鈴木', hasAvatar: false, left: false }]
      return reply(201, dms[0])
    }
    if (path.endsWith('/replies')) return reply(200, [])
    return reply(200, path.startsWith('/api/channels/20/') ? [post] : [])
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const open = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
const side = () => within(screen.getByRole('complementary'))

test('左の一覧に自分以外が出て、選ぶと DM を始めて開く。DM はチャンネルとして購読しない', async () => {
  open('/w/1/c/10')
  await screen.findByRole('heading', { name: '# 雑談' })
  expect(side().queryByRole('button', { name: '山田' })).toBeNull()
  fireEvent.click(side().getByRole('button', { name: '鈴木' }))
  await screen.findByRole('heading', { name: 'DM: 鈴木' })
  expect(sent).toEqual(['POST /api/workspaces/1/dms {"loginId":"suzuki"}'])
  expect(subscribed).toEqual([10])
  expect(screen.queryByRole('button', { name: 'チャンネルを削除' })).toBeNull()
  expect(screen.queryByRole('button', { name: '退出する' })).toBeNull()
  expect(screen.getByLabelText('メッセージ')).toBeTruthy()
})

test('相手が退出した DM は読むだけ。入力欄・リアクション・返信の入力を出さない', async () => {
  dms = [dm(true)]
  open('/w/1/c/20')
  await screen.findByText('DM の本文')
  expect(side().getByRole('link', { name: '佐藤（退出済み）' })).toBeTruthy()
  expect(screen.getByText(/過去のやりとりは読めますが、送れません/)).toBeTruthy()
  expect(screen.queryByLabelText('メッセージ')).toBeNull()
  expect(screen.getByRole<HTMLButtonElement>('button', { name: '👍 1' }).disabled).toBe(true)
  expect(screen.queryByRole('button', { name: '🎉' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: '返信 1 件' }))
  await screen.findByRole('region', { name: 'スレッド' })
  expect(screen.queryByLabelText('返信')).toBeNull()
})

test('相手が退出した知らせで、開いている DM が読むだけに変わる', async () => {
  dms = [dm(false)]
  open('/w/1/c/20')
  await screen.findByText('DM の本文')
  expect(screen.getByLabelText('メッセージ')).toBeTruthy()
  dms = [dm(true)]
  act(() => emit({ type: 'MEMBERSHIP_CHANGED' }))
  await screen.findByText(/過去のやりとりは読めますが、送れません/)
  expect(screen.queryByLabelText('メッセージ')).toBeNull()
})

test('左の一覧に、アバターを設定した相手は画像、していない相手は頭文字を出す', async () => {
  dms = [dm(true)]
  suzukiAvatar = true
  open('/w/1/c/10')
  const suzuki = await screen.findByRole('button', { name: '鈴木' })
  expect(suzuki.querySelector('img')?.getAttribute('src')).toBe('/api/users/suzuki/avatar')
  const sato = screen.getByRole('link', { name: '佐藤（退出済み）' })
  expect(sato.querySelector('img')).toBeNull()
  expect(sato.querySelector('[data-initial="佐"]')).toBeTruthy()
})
