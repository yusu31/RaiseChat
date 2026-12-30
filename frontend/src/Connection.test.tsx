import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App.tsx'
import type { RealtimeEvent } from './realtime.ts'

let emit: (event: RealtimeEvent) => void
let closed = 0
vi.mock('./realtime.ts', () => ({
  connectRealtime: (onEvent: (event: RealtimeEvent) => void) => {
    emit = onEvent
    return { setChannels: () => {}, close: () => (closed += 1), typing: () => {} }
  },
}))

const me = { loginId: 'yamada', displayName: '山田', statusText: null, hasAvatar: false }
const LOST = '接続が切れました。つなぎ直しています…'
const EXPIRED = 'ログインが切れました。もう一度ログインしてください'
/** /api/me の答え。down はサーバーに届かない */
let session: 'ok' | 'expired' | 'down'

beforeEach(() => {
  session = 'ok'
  closed = 0
  vi.useFakeTimers({ shouldAdvanceTime: true })
  vi.stubGlobal('fetch', (path: string) => {
    const reply = (status: number, data?: unknown) =>
      Promise.resolve(new Response(data ? JSON.stringify(data) : null, { status }))
    if (path === '/api/me') {
      if (session === 'down') return Promise.reject(new TypeError('Failed to fetch'))
      return session === 'ok' ? reply(200, me) : reply(401)
    }
    if (path === '/api/auth/logout') {
      // サーバーはログアウトの答えを返す前に接続を切る
      session = 'expired'
      emit({ type: 'DISCONNECTED' })
      return new Promise((resolve) => setTimeout(() => resolve(new Response(null, { status: 204 })), 50))
    }
    if (path === '/api/workspaces') return reply(200, [])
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
    <MemoryRouter>
      <App />
    </MemoryRouter>,
  )
  await screen.findByText('まだワークスペースがありません')
}
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

test('接続が切れて 3 秒戻らなければ知らせを出し、つながったら消す', async () => {
  await open()
  act(() => emit({ type: 'DISCONNECTED' }))
  await pass(2900)
  expect(screen.queryByText(LOST)).toBeNull()
  await pass(200)
  expect(screen.getByText(LOST).getAttribute('role')).toBe('status')
  act(() => emit({ type: 'CONNECTED' }))
  expect(screen.queryByText(LOST)).toBeNull()
})

test('3 秒より前につながったら、知らせを出さない', async () => {
  await open()
  act(() => emit({ type: 'DISCONNECTED' }))
  await pass(2000)
  act(() => emit({ type: 'CONNECTED' }))
  await pass(5000)
  expect(screen.queryByText(LOST)).toBeNull()
})

test('つなぎ直しに何度失敗しても、最初に切れてから 3 秒で出す', async () => {
  await open()
  act(() => emit({ type: 'DISCONNECTED' }))
  await pass(2000)
  act(() => emit({ type: 'DISCONNECTED' }))
  await pass(1100)
  expect(screen.getByText(LOST)).toBeTruthy()
})

test('切れたときにログインも切れていたら、理由を出してログイン画面へ移る', async () => {
  await open()
  session = 'expired'
  act(() => emit({ type: 'DISCONNECTED' }))
  expect((await screen.findByText(EXPIRED)).getAttribute('role')).toBe('status')
  expect(screen.getByRole('button', { name: 'ログイン' })).toBeTruthy()
  // つなぎ直しも止める
  expect(closed).toBe(1)
})

test('サーバーに届かない間は、ログイン画面へ移さない', async () => {
  await open()
  session = 'down'
  act(() => emit({ type: 'DISCONNECTED' }))
  await pass(4000)
  expect(screen.getByText(LOST)).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'ログイン' })).toBeNull()
  // 戻ったサーバーがログインを忘れていたら、次に切れたときに移る
  session = 'expired'
  act(() => emit({ type: 'DISCONNECTED' }))
  await screen.findByText(EXPIRED)
})

test('自分でログアウトしたときは、ログインが切れたとは言わない', async () => {
  await open()
  screen.getByRole('button', { name: 'ログアウト' }).click()
  await screen.findByRole('button', { name: 'ログイン' })
  await pass(100)
  await waitFor(() => expect(closed).toBe(1))
  expect(screen.queryByText(EXPIRED)).toBeNull()
})
