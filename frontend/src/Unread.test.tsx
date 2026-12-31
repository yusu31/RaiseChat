import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App.tsx'
import type { Unread } from './api.ts'
import type { RealtimeEvent } from './realtime.ts'

let emit: (event: RealtimeEvent) => void
vi.mock('./realtime.ts', () => ({
  connectRealtime: (onEvent: (event: RealtimeEvent) => void) => {
    emit = onEvent
    return { setChannels: () => {}, close: () => {}, typing: () => {} }
  },
}))

let unread: Unread[] = []
let reads: string[] = []
const notified: { title: string; notice?: Notification }[] = []
let permission: NotificationPermission = 'default'

class FakeNotification {
  static get permission() {
    return permission
  }
  static requestPermission = vi.fn(() => Promise.resolve((permission = 'granted')))
  onclick: (() => void) | null = null
  constructor(title: string) {
    notified.push({ title, notice: this as unknown as Notification })
  }
}

const post = {
  id: 7,
  channelId: 10,
  author: { loginId: 'sato', displayName: '佐藤', hasAvatar: false },
  body: '投稿',
  createdAt: '2026-12-17T03:00:00Z',
  editedAt: null,
  parentId: null,
  replyCount: 0,
  reactions: [],
  mentions: [],
  attachments: [],
}

beforeEach(() => {
  localStorage.clear()
  reads = []
  notified.length = 0
  permission = 'default'
  unread = [
    { channelId: 10, unread: 1, mentions: 0 },
    { channelId: 11, unread: 3, mentions: 2 },
    { channelId: 20, unread: 4, mentions: 0 },
  ]
  document.cookie = 'XSRF-TOKEN=token-1'
  vi.stubGlobal('Notification', FakeNotification)
  vi.stubGlobal('fetch', (path: string, init: RequestInit = {}) => {
    const reply = (status: number, data?: unknown) =>
      Promise.resolve(new Response(data ? JSON.stringify(data) : null, { status }))
    if (path === '/api/me') return reply(200, { loginId: 'yamada', displayName: '山田', hasAvatar: false })
    if (path === '/api/workspaces') return reply(200, [{ id: 1, name: '開発チーム', isOwner: false }])
    if (path === '/api/workspaces/1/channels')
      return reply(200, [
        { id: 10, name: '雑談', kind: 'PUBLIC' },
        { id: 11, name: '開発', kind: 'PUBLIC' },
      ])
    if (path === '/api/workspaces/1/dms')
      return reply(200, [{ channelId: 20, loginId: 'sato', displayName: '佐藤', hasAvatar: false, left: false }])
    if (path === '/api/workspaces/1/members') return reply(200, [{ loginId: 'sato', displayName: '佐藤' }])
    if (path === '/api/workspaces/1/unread') return reply(200, unread)
    if (path === '/api/channels/10/read') {
      reads.push(init.body as string)
      unread = unread.map((u) => (u.channelId === 10 ? { ...u, unread: 0 } : u))
      return reply(204)
    }
    return reply(200, [post])
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const open = () =>
  render(
    <MemoryRouter initialEntries={['/w/1/c/10']}>
      <App />
    </MemoryRouter>,
  )
const link = (name: RegExp) => within(screen.getByRole('complementary')).getByRole('link', { name })

test('チャンネルと DM に未読の数が出て、開いた所は 0 になる', async () => {
  open()
  await vi.waitFor(() => expect(reads).toEqual(['{"lastMessageId":7}']))
  await vi.waitFor(() => expect(link(/雑談/).textContent).toBe('# 雑談'))
  expect(link(/開発/).textContent).toBe('# 開発3@2')
  expect(link(/佐藤/).textContent).toBe('佐藤4')
})

test('知らせが届いたら数を取り直す', async () => {
  open()
  await vi.waitFor(() => expect(link(/開発/).textContent).toBe('# 開発3@2'))
  unread = [{ channelId: 11, unread: 5, mentions: 2 }]
  act(() => emit({ type: 'MESSAGE_DELETED', channelId: 11, messageId: 3 }))
  await vi.waitFor(() => expect(link(/開発/).textContent).toBe('# 開発5@2'))
})

const mention: RealtimeEvent = {
  type: 'MENTIONED',
  channelId: 11,
  messageId: 9,
  parentId: null,
  from: '佐藤',
  channelKind: 'PUBLIC',
  channelName: '開発',
}

test('許可するまでは通知せずメンションの数を出し、許可すると通知が出て数は消える', async () => {
  open()
  await screen.findByRole('button', { name: '通知を許可' })
  await vi.waitFor(() => expect(link(/開発/).textContent).toContain('@2'))
  act(() => emit(mention))
  expect(notified).toHaveLength(0)
  fireEvent.click(screen.getByRole('button', { name: '通知を許可' }))
  await vi.waitFor(() => expect(screen.queryByRole('button', { name: '通知を許可' })).toBeNull())
  expect(link(/開発/).textContent).toBe('# 開発3')
  act(() => emit(mention))
  expect(notified.map((n) => n.title)).toEqual(['佐藤さんがあなたをメンションしました #開発'])
})

test('許可を求めてブロックされたら、直し方を出す。閉じたら次に開いても出さない', async () => {
  FakeNotification.requestPermission.mockImplementationOnce(() => Promise.resolve((permission = 'denied')))
  open()
  fireEvent.click(await screen.findByRole('button', { name: '通知を許可' }))
  expect(await screen.findByText(/通知がブロックされています/)).toBeTruthy()
  expect(screen.queryByRole('button', { name: '通知を許可' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: '案内を閉じる' }))
  expect(screen.queryByText(/通知がブロックされています/)).toBeNull()
  cleanup()
  open()
  await vi.waitFor(() => expect(link(/開発/)).toBeTruthy())
  expect(screen.queryByText(/通知がブロックされています/)).toBeNull()
})

test('前からブロックされているときも、直し方を出す', async () => {
  permission = 'denied'
  open()
  expect(await screen.findByText(/通知がブロックされています/)).toBeTruthy()
})

test('許可の返事を待つ間は、どこで選ぶかを伝える', async () => {
  FakeNotification.requestPermission.mockImplementationOnce(() => new Promise(() => {}))
  open()
  fireEvent.click(await screen.findByRole('button', { name: '通知を許可' }))
  expect(await screen.findByText(/アドレス欄の近くに出る確認/)).toBeTruthy()
})

test('許可を求められなかったときは、帯を残してもう一度押せる', async () => {
  FakeNotification.requestPermission.mockImplementationOnce(() => Promise.reject(new Error('使えない')))
  open()
  fireEvent.click(await screen.findByRole('button', { name: '通知を許可' }))
  await vi.waitFor(() => expect(screen.getByRole('button', { name: '通知を許可' }).hasAttribute('disabled')).toBe(false))
  expect(screen.getByText('メンションをブラウザの通知で受け取れます')).toBeTruthy()
})
