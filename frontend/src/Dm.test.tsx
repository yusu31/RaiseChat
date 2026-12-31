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
    return { setChannels: (ids: number[]) => (subscribed = ids), close: () => {}, typing: () => {} }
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
let unread: { channelId: number; unread: number; mentions: number }[] = []

beforeEach(() => {
  suzukiAvatar = false
  unread = []
  dms = []
  sent = []
  document.cookie = 'XSRF-TOKEN=token-1'
  vi.stubGlobal('fetch', (path: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET'
    const reply = (status: number, data?: unknown) =>
      Promise.resolve(new Response(data ? JSON.stringify(data) : null, { status }))
    if (path.endsWith('/unread')) return reply(200, unread)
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

test('まだ話していない相手は一覧に出さず、「DM を始める」の窓から選んで始める。DM はチャンネルとして購読しない', async () => {
  open('/w/1/c/10')
  await screen.findByRole('heading', { name: '# 雑談' })
  expect(side().queryByRole('button', { name: '鈴木' })).toBeNull()
  fireEvent.click(side().getByRole('button', { name: '＋ DM を始める' }))
  const dialog = screen.getByRole('dialog', { name: 'DM を始める' })
  // 自分は選べない
  expect(within(dialog).queryByRole('radio', { name: /山田/ })).toBeNull()
  fireEvent.click(within(dialog).getByRole('radio', { name: /鈴木/ }))
  fireEvent.click(within(dialog).getByRole('button', { name: '始める' }))
  await screen.findByRole('heading', { name: 'DM: 鈴木 @suzuki' })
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
  dms = [{ channelId: 30, loginId: 'suzuki', displayName: '鈴木', hasAvatar: true, left: false }, dm(true)]
  open('/w/1/c/10')
  const suzuki = await screen.findByRole('link', { name: '鈴木' })
  expect(suzuki.querySelector('img')?.getAttribute('src')).toBe('/api/users/suzuki/avatar')
  const sato = screen.getByRole('link', { name: '佐藤（退出済み）' })
  expect(sato.querySelector('img')?.getAttribute('src')?.startsWith('data:image/svg+xml')).toBe(true)
  expect(sato.querySelector('[data-initial="佐"]')).toBeTruthy()
})

const many = (count: number): Dm[] =>
  Array.from({ length: count }, (_, i) => ({ channelId: 100 + i, loginId: `u${i}`, displayName: `相手${i}`, hasAvatar: false, left: false }))
// 名前の欄だけを読む（未読の数の札は含めない）
const dmNames = () =>
  side()
    .getAllByRole('link')
    .map((a) => a.querySelector('.label')?.textContent ?? '')
    .filter((name) => name.startsWith('相手'))

test('DM が 6 人以上なら、上の 5 人だけを出して残りを畳み、開くと全員、閉じると 5 人に戻る', async () => {
  dms = many(7)
  open('/w/1/c/10')
  await screen.findByRole('link', { name: '相手0' })
  expect(dmNames()).toEqual(['相手0', '相手1', '相手2', '相手3', '相手4'])
  fireEvent.click(side().getByRole('button', { name: 'ほか 2 人を表示' }))
  expect(dmNames()).toHaveLength(7)
  fireEvent.click(side().getByRole('button', { name: '少なく表示' }))
  expect(dmNames()).toHaveLength(5)
})

test('ちょうど 5 人なら畳まない', async () => {
  dms = many(5)
  open('/w/1/c/10')
  await screen.findByRole('link', { name: '相手4' })
  expect(side().queryByRole('button', { name: /ほか/ })).toBeNull()
})

test('畳んだ中でも、未読がある相手と、今開いている相手は出す', async () => {
  dms = many(8)
  unread = [{ channelId: 106, unread: 2, mentions: 0 }]
  open('/w/1/c/105')
  await screen.findByRole('link', { name: /相手6/ })
  expect(dmNames()).toEqual(['相手0', '相手1', '相手2', '相手3', '相手4', '相手5', '相手6'])
  expect(side().getByRole('link', { name: /相手6/ }).querySelector('.badge')?.textContent).toBe('2')
  expect(side().getByRole('button', { name: 'ほか 1 人を表示' })).toBeTruthy()
})

const openPicker = async () => {
  open('/w/1/c/10')
  await screen.findByRole('heading', { name: '# 雑談' })
  fireEvent.click(side().getByRole('button', { name: '＋ DM を始める' }))
  return within(screen.getByRole('dialog', { name: 'DM を始める' }))
}
const partnerIds = (dialog: ReturnType<typeof side>) =>
  dialog.queryAllByRole<HTMLInputElement>('radio').map((r) => r.value)

test.each([
  ['名前の一部', '鈴', ['suzuki']],
  ['ID の一部', 'uzu', ['suzuki']],
  ['大文字・全角・@ 付き', ' ＠ＳＵＺＵ ', ['suzuki']],
  ['空に戻す', '', ['suzuki']],
])('相手を絞り込める（%s）', async (_, typed, expected) => {
  const dialog = await openPicker()
  fireEvent.change(dialog.getByRole('searchbox'), { target: { value: typed } })
  expect(partnerIds(dialog)).toEqual(expected)
})

test('当てはまる相手がいなければ、そう出して、何も送らない', async () => {
  const dialog = await openPicker()
  fireEvent.change(dialog.getByRole('searchbox'), { target: { value: 'zzz' } })
  expect(dialog.getByText('当てはまる相手がいません')).toBeTruthy()
  expect(partnerIds(dialog)).toEqual([])
  fireEvent.click(dialog.getByRole('button', { name: '始める' }))
  expect(sent).toEqual([])
})

test('絞り込んで 1 人になったら、選ばなくてもそのまま始められる', async () => {
  const dialog = await openPicker()
  fireEvent.change(dialog.getByRole('searchbox'), { target: { value: 'suzuki' } })
  fireEvent.click(dialog.getByRole('button', { name: '始める' }))
  await screen.findByRole('heading', { name: 'DM: 鈴木 @suzuki' })
  expect(sent).toEqual(['POST /api/workspaces/1/dms {"loginId":"suzuki"}'])
})

test('退出した相手との過去の DM も候補に出し、選ぶと API を呼ばずにその DM を開く', async () => {
  dms = [dm(true)]
  const dialog = await openPicker()
  fireEvent.click(dialog.getByRole('radio', { name: /佐藤.*退出済み/ }))
  fireEvent.click(dialog.getByRole('button', { name: '始める' }))
  await screen.findByRole('heading', { name: 'DM: 佐藤 @sato' })
  expect(sent).toEqual([])
})

test.each([
  [20, 20, null],
  [23, 20, 'ほか 3 人は検索で探す'],
])('DM が %i 人なら、開いても左は %i 人まで', async (count, shown, more) => {
  dms = many(count)
  open('/w/1/c/10')
  await screen.findByRole('link', { name: '相手0' })
  fireEvent.click(side().getByRole('button', { name: 'ほか 15 人を表示' }))
  expect(dmNames()).toHaveLength(shown)
  expect(side().queryByRole('button', { name: /検索で探す/ })?.textContent ?? null).toBe(more)
  if (more) {
    fireEvent.click(side().getByRole('button', { name: more }))
    expect(screen.getByRole('dialog', { name: 'DM を始める' })).toBeTruthy()
  }
})
