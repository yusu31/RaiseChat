import { act, cleanup, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App.tsx'
import type { RealtimeEvent } from './realtime.ts'

let emit: (event: RealtimeEvent) => void
vi.mock('./realtime.ts', () => ({
  connectRealtime: (onEvent: (event: RealtimeEvent) => void) => {
    emit = onEvent
    return { setChannels: () => {}, close: () => {}, typing: () => {} }
  },
}))

const me = { loginId: 'yamada', displayName: '山田', statusText: null, hasAvatar: false }
let sato: boolean
/** 立てている間は、メンバー一覧の答えを返さない */
let hold: Promise<void> | undefined

const members = () => [
  // 自分の分は、つないだ直後の答えではまだオフラインのことがある
  { ...me, role: 'OWNER', online: false },
  { loginId: 'sato', displayName: '佐藤', statusText: null, hasAvatar: false, role: 'MEMBER', online: sato },
]
const dms = [
  { channelId: 20, loginId: 'sato', displayName: '佐藤', hasAvatar: false, left: false },
  { channelId: 21, loginId: 'mori', displayName: '森', hasAvatar: false, left: true },
]

beforeEach(() => {
  sato = false
  hold = undefined
  vi.stubGlobal('fetch', async (path: string) => {
    const reply = (data: unknown) => new Response(JSON.stringify(data), { status: 200 })
    if (path === '/api/me') return reply(me)
    if (path === '/api/workspaces') return reply([{ id: 1, name: '開発チーム', isOwner: true }])
    if (path === '/api/workspaces/1/channels') return reply([{ id: 10, name: '雑談', kind: 'PUBLIC' }])
    if (path === '/api/workspaces/1/dms') return reply(dms)
    if (path === '/api/workspaces/1/members') {
      const answer = members()
      await hold
      return reply(answer)
    }
    return reply([])
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

async function open() {
  render(
    <MemoryRouter initialEntries={['/w/1/members']}>
      <App />
    </MemoryRouter>,
  )
  await screen.findByText('@sato')
  await screen.findByRole('link', { name: /佐藤/ })
}
const row = (id: string) => within(screen.getByText(`@${id}`).closest('li')!)
const dm = (name: RegExp) => within(screen.getByRole('link', { name }))
const change = (loginId: string, online: boolean) => act(() => emit({ type: 'PRESENCE_CHANGED', loginId, online }))

test('メンバー一覧と DM の一覧に在席が出て、知らせが届くと変わる', async () => {
  await open()
  expect(row('sato').getByText('オフライン')).toBeTruthy()
  expect(dm(/佐藤/).queryByText('オンライン')).toBeNull()
  change('sato', true)
  expect(row('sato').getByText('オンライン')).toBeTruthy()
  expect(dm(/佐藤/).getByText('オンライン')).toBeTruthy()
  change('sato', false)
  expect(row('sato').getByText('オフライン')).toBeTruthy()
  expect(dm(/佐藤/).queryByText('オンライン')).toBeNull()
})

test('自分はいつもオンライン。退出した相手には在席を出さない', async () => {
  await open()
  expect(row('yamada').getByText('オンライン')).toBeTruthy()
  change('mori', true)
  expect(dm(/森/).queryByText('オンライン')).toBeNull()
})

test('つなぎ直したら、切れていた間の変化を取り直す', async () => {
  sato = true
  await open()
  expect(row('sato').getByText('オンライン')).toBeTruthy()
  sato = false
  act(() => emit({ type: 'CONNECTED' }))
  expect(await row('sato').findByText('オフライン')).toBeTruthy()
})

test('一覧を取り直している途中に届いた変化は、古い答えで消えない', async () => {
  await open()
  let release = () => {}
  hold = new Promise((resolve) => (release = resolve))
  act(() => emit({ type: 'CONNECTED' }))
  change('sato', true)
  await act(async () => {
    release()
    await new Promise((resolve) => setTimeout(resolve, 20))
  })
  expect(row('sato').getByText('オンライン')).toBeTruthy()
})
