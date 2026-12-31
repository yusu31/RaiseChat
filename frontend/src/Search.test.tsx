import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App.tsx'
import type { Hit, Message } from './api.ts'
import type { RealtimeEvent } from './realtime.ts'

let emit: (event: RealtimeEvent) => void
vi.mock('./realtime.ts', () => ({
  connectRealtime: (onEvent: (event: RealtimeEvent) => void) => {
    emit = onEvent
    return { setChannels: () => {}, close: () => {}, typing: () => {} }
  },
}))

const author = { loginId: 'sato', displayName: '佐藤', hasAvatar: false }
const message = (id: number, body: string, extra: Partial<Message> = {}): Message => ({
  id,
  channelId: 10,
  author,
  body,
  createdAt: '2026-12-17T03:00:00Z',
  editedAt: null,
  parentId: null,
  replyCount: 0,
  reactions: [],
  mentions: [],
  attachments: [],
  ...extra,
})
const hit = (messageId: number, body: string, extra: Partial<Hit> = {}): Hit => ({
  messageId,
  channelId: 10,
  channelKind: 'PUBLIC',
  channelName: '雑談',
  dmPartner: null,
  parentId: null,
  author,
  body,
  createdAt: '2026-12-17T03:00:00Z',
  ...extra,
})

let hits: Hit[] = []
let asked: string[] = []
// 前後の読み込み（around）の返事を止めておく門。開けるまで返さない
let gate: Promise<void> | undefined
// 100 件あるうちの around の前後を返す
const all = Array.from({ length: 100 }, (_, i) => message(i + 1, `投稿${i + 1}`))

beforeEach(() => {
  asked = []
  gate = undefined
  hits = [hit(10, '投稿10'), hit(201, '返信の本文', { parentId: 40 })]
  vi.stubGlobal('fetch', (path: string) => {
    const reply = (data: unknown) => Promise.resolve(new Response(JSON.stringify(data), { status: 200 }))
    const url = new URL(path, 'http://x')
    if (path.endsWith('/unread')) return Promise.resolve(new Response('[]'))
    if (path.endsWith('/read')) return Promise.resolve(new Response(null, { status: 204 }))
    if (path === '/api/me') return reply({ loginId: 'yamada', displayName: '山田', statusText: null, hasAvatar: false })
    if (path === '/api/workspaces') return reply([{ id: 1, name: '開発チーム', isOwner: false }])
    if (path === '/api/workspaces/1/channels') return reply([{ id: 10, name: '雑談', kind: 'PUBLIC' }])
    if (path === '/api/workspaces/1/dms' || path === '/api/workspaces/1/members') return reply([])
    asked.push(decodeURIComponent(path))
    if (url.pathname === '/api/workspaces/1/search') return reply(hits)
    if (path.endsWith('/replies')) return reply([message(201, '返信の本文', { parentId: 40 })])
    const around = Number(url.searchParams.get('around') ?? 0)
    const page = around ? all.filter((m) => m.id > around - 25 && m.id <= around + 26) : all.slice(50)
    if (around && gate) return gate.then(() => reply([...page].reverse()))
    return reply([...page].reverse())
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
const search = (word: string) => {
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: word } })
  fireEvent.submit(screen.getByRole('search'))
}

test('検索して結果を押すと、その場所が開いて強調される。新着は混ぜず、最新へ戻れる', async () => {
  open('/w/1/c/10')
  await screen.findByText('投稿100')
  search('投稿 & 1')
  await screen.findByText('「投稿 & 1」の検索結果 2 件')
  expect(asked).toContain('/api/workspaces/1/search?q=投稿 & 1')
  fireEvent.click(screen.getByRole('link', { name: /投稿10/ }))
  const found = await screen.findByText('投稿10')
  expect(found.closest('li')!.className).toContain('hit')
  expect(screen.queryByText('投稿100')).toBeNull()
  act(() => emit({ type: 'MESSAGE_CREATED', channelId: 10, messageId: 101, message: message(101, '新着') }))
  expect(screen.queryByText('新着')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: '最新のメッセージへ' }))
  await screen.findByText('投稿100')
})

test('前後を読み込んだ直後（画面に出る前）に届いた新着も混ぜない（#112 の競合）', async () => {
  let open_!: () => void
  gate = new Promise((resolve) => (open_ = resolve))
  open('/w/1/c/10?around=10')
  await vi.waitFor(() => expect(asked).toContain('/api/channels/10/messages?around=10'))
  // 返事を受け取って state を決めたところで、まだ描き直さないうちに新着を届ける（CI の遅さで起きた順番）
  await act(async () => {
    open_()
    for (let i = 0; i < 10; i++) await new Promise((resolve) => setTimeout(resolve, 0))
    emit({ type: 'MESSAGE_CREATED', channelId: 10, messageId: 101, message: message(101, '新着') })
  })
  await screen.findByText('投稿10')
  expect(screen.queryByText('新着')).toBeNull()
})

test('返信の結果は、親の前後とスレッドを開く。閉じても場所は変わらない', async () => {
  open('/w/1/search?q=%E8%BF%94%E4%BF%A1')
  fireEvent.click(await screen.findByRole('link', { name: /返信の本文/ }))
  await screen.findByRole('region', { name: 'スレッド' })
  await screen.findByText('返信の本文')
  expect(asked).toContain('/api/channels/10/messages?around=40')
  fireEvent.click(screen.getByRole('button', { name: '閉じる' }))
  expect(screen.getByText('投稿40')).toBeTruthy()
  expect(screen.queryByText('投稿100')).toBeNull()
})

test('後ろがちょうど25件なら最新まで読めているので、新着を足す', async () => {
  open('/w/1/c/10?around=75')
  await screen.findByText('投稿100')
  expect(screen.queryByRole('button', { name: '最新のメッセージへ' })).toBeNull()
  act(() => emit({ type: 'MESSAGE_CREATED', channelId: 10, messageId: 101, message: message(101, '新着') }))
  expect(screen.getByText('新着')).toBeTruthy()
})

test('見つからないときは、探す範囲を伝える', async () => {
  hits = []
  open('/w/1/search?q=zzz')
  await screen.findByText('見つかりませんでした')
  expect(screen.getByText('参加しているチャンネルと自分の DM だけを探します')).toBeTruthy()
})

test('検索の結果は装飾して出し、記号は出さない。結果の中にリンクは作らない', async () => {
  hits = [hit(10, '**明日の練習** [資料](https://example.com/a) ![図](https://example.com/b.png)')]
  render(
    <MemoryRouter initialEntries={['/w/1/search?q=練習']}>
      <App />
    </MemoryRouter>,
  )
  const strong = await screen.findByText('明日の練習')
  expect(strong.tagName).toBe('STRONG')
  const result = strong.closest('a')!
  expect(result.textContent).not.toContain('**')
  expect(result.textContent).toContain('資料')
  expect(result.querySelector('a, img')).toBeNull()
})

