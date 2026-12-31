import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App.tsx'
import type { Message } from './api.ts'
import type { RealtimeEvent } from './realtime.ts'

let emit: (event: RealtimeEvent) => void
let typed: number[] = []
vi.mock('./realtime.ts', () => ({
  connectRealtime: (onEvent: (event: RealtimeEvent) => void) => {
    emit = onEvent
    return { setChannels: () => {}, close: () => {}, typing: (id: number) => typed.push(id) }
  },
}))

const me = { loginId: 'yamada', displayName: '山田', statusText: null, hasAvatar: false }
const post = (id: number, loginId: string, parentId: number | null = null): Message => ({
  id,
  channelId: 10,
  author: { loginId, displayName: loginId, hasAvatar: false },
  body: `本文${id}`,
  createdAt: '2026-12-30T03:00:00Z',
  editedAt: null,
  parentId,
  replyCount: 0,
  reactions: [],
  mentions: [],
  attachments: [],
})

beforeEach(() => {
  typed = []
  vi.useFakeTimers({ shouldAdvanceTime: true })
  vi.stubGlobal('fetch', (path: string, init: RequestInit = {}) => {
    const reply = (status: number, data: unknown) => Promise.resolve(new Response(JSON.stringify(data), { status }))
    if (path === '/api/me') return reply(200, me)
    if (path === '/api/workspaces') return reply(200, [{ id: 1, name: '開発チーム', isOwner: true }])
    if (path === '/api/workspaces/1/channels') return reply(200, [{ id: 10, name: '雑談', kind: 'PUBLIC' }])
    if (init.method === 'POST' && path.endsWith('/messages')) return reply(201, post(5, 'yamada'))
    return reply(200, [])
  })
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

async function open() {
  render(
    <MemoryRouter initialEntries={['/w/1/c/10']}>
      <App />
    </MemoryRouter>,
  )
  await screen.findByText('まだメッセージがありません')
}
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const typing = (loginId: string, displayName: string, channelId = 10) =>
  act(() => emit({ type: 'TYPING', channelId, loginId, displayName }))
const type = (value: string) => fireEvent.change(screen.getByLabelText('メッセージ'), { target: { value } })

test('相手が入力中なら名前を出し、5 秒続きが無ければ消す', async () => {
  await open()
  typing('sato', '佐藤')
  expect(screen.getByText('佐藤 が入力中…')).toBeTruthy()
  await pass(4000)
  // 続きが届いたら、そこから数え直す
  typing('sato', '佐藤')
  await pass(4000)
  expect(screen.getByText('佐藤 が入力中…')).toBeTruthy()
  await pass(1100)
  expect(screen.queryByText(/入力中/)).toBeNull()
})

test('2 人は名前を並べ、3 人からは人数にする', async () => {
  await open()
  typing('sato', '佐藤')
  typing('suzuki', '鈴木')
  expect(screen.getByText('佐藤 と 鈴木 が入力中…')).toBeTruthy()
  typing('mori', '森')
  expect(screen.getByText('3 人が入力中…')).toBeTruthy()
})

test('自分の分と、ほかのチャンネルの分は出さない', async () => {
  await open()
  typing('yamada', '山田')
  typing('sato', '佐藤', 11)
  expect(screen.queryByText(/入力中/)).toBeNull()
})

test('その人の投稿が届いたらすぐ消し、ほかの人の分は残す', async () => {
  await open()
  typing('sato', '佐藤')
  typing('suzuki', '鈴木')
  act(() => emit({ type: 'MESSAGE_CREATED', channelId: 10, messageId: 1, message: post(1, 'sato') }))
  expect(screen.getByText('鈴木 が入力中…')).toBeTruthy()
})

test('打っている間は 3 秒に 1 回だけ知らせる。空にしたときは知らせない', async () => {
  await open()
  type('')
  expect(typed).toEqual([])
  type('こ')
  type('こん')
  await pass(2900)
  type('こんに')
  expect(typed).toEqual([10])
  await pass(200)
  type('こんにち')
  expect(typed).toEqual([10, 10])
  type('')
  await pass(3100)
  type('')
  expect(typed).toEqual([10, 10])
})

test('送った後は、次に打ったときにすぐ知らせる', async () => {
  await open()
  type('はい')
  fireEvent.click(screen.getByRole('button', { name: '送信' }))
  await screen.findByText('本文5')
  type('つ')
  expect(typed).toEqual([10, 10])
})
