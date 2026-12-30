import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App.tsx'

vi.mock('./realtime.ts', () => ({ connectRealtime: () => ({ setChannels: () => {}, close: () => {}, typing: () => {} }) }))

type Call = { method: string; path: string; body: unknown; token: string | null }
let calls: Call[] = []
let loggedIn = false
let failWith: { status: number; detail: string } | null = null

const me = { loginId: 'yamada', displayName: '山田', statusText: null, hasAvatar: false }
const json = (status: number, data?: unknown) =>
  new Response(data ? JSON.stringify(data) : null, { status })

beforeEach(() => {
  calls = []
  loggedIn = false
  failWith = null
  document.cookie = 'XSRF-TOKEN=token-1'
  vi.stubGlobal('fetch', (path: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET'
    const headers = new Headers(init.headers)
    const body: unknown = typeof init.body === 'string' ? JSON.parse(init.body) : null
    calls.push({ method, path, body, token: headers.get('X-XSRF-TOKEN') })
    if (path === '/api/me') return Promise.resolve(loggedIn ? json(200, me) : json(401))
    if (failWith) return Promise.resolve(json(failWith.status, { detail: failWith.detail }))
    if (path === '/api/auth/login') loggedIn = true
    if (path === '/api/auth/logout') loggedIn = false
    if (path === '/api/workspaces') return Promise.resolve(json(200, []))
    return Promise.resolve(path === '/api/auth/register' ? json(201) : json(200, me))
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

async function submit(button: string) {
  fireEvent.change(await screen.findByLabelText(/ユーザーID/), { target: { value: 'yamada' } })
  fireEvent.change(screen.getByLabelText(/パスワード/), { target: { value: 'court-sample-2026!' } })
  fireEvent.click(screen.getByRole('button', { name: button }))
}

const posts = () => calls.filter((c) => c.method === 'POST').map((c) => c.path)

test('ログインしていないと、ログイン画面に移る', async () => {
  open('/')
  expect(await screen.findByRole('button', { name: 'ログイン' })).toBeTruthy()
})

test('ログインすると CSRF トークン付きで送り、ログイン後の画面になる', async () => {
  open('/login')
  await submit('ログイン')
  expect(await screen.findByText('まだワークスペースがありません')).toBeTruthy()
  const login = calls.find((c) => c.path === '/api/auth/login')
  expect(login?.body).toEqual({ loginId: 'yamada', password: 'court-sample-2026!' })
  expect(login?.token).toBe('token-1')
})

test('ログインに失敗すると理由が出て、画面は移らない', async () => {
  failWith = { status: 401, detail: 'ユーザーID かパスワードが違います' }
  open('/login')
  await submit('ログイン')
  expect((await screen.findByRole('alert')).textContent).toBe('ユーザーID かパスワードが違います')
  expect(screen.queryByText('まだワークスペースがありません')).toBeNull()
})

test('登録すると、そのままログインする', async () => {
  open('/register')
  await submit('登録する')
  expect(await screen.findByText('まだワークスペースがありません')).toBeTruthy()
  expect(posts()).toEqual(['/api/auth/register', '/api/auth/login'])
})

test('登録に失敗したら、ログインは呼ばない', async () => {
  failWith = { status: 409, detail: 'このユーザーID はすでに使われています' }
  open('/register')
  await submit('登録する')
  expect((await screen.findByRole('alert')).textContent).toBe('このユーザーID はすでに使われています')
  expect(posts()).toEqual(['/api/auth/register'])
})

test('ログアウトすると、ログイン画面に戻る', async () => {
  loggedIn = true
  open('/')
  fireEvent.click(await screen.findByRole('button', { name: 'ログアウト' }))
  expect(await screen.findByRole('button', { name: 'ログイン' })).toBeTruthy()
  expect(posts()).toEqual(['/api/auth/logout'])
})

test.each(['/login', '/register'])('%s でパスワードの表示を切り替えられる。送信はしない', async (path) => {
  open(path)
  const input = await screen.findByLabelText<HTMLInputElement>(/パスワード/)
  expect(input.type).toBe('password')
  const toggle = screen.getByRole('button', { name: '入力した文字を表示' })
  expect(toggle.getAttribute('aria-pressed')).toBe('false')
  fireEvent.click(toggle)
  expect(input.type).toBe('text')
  expect(toggle.getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(toggle)
  expect(input.type).toBe('password')
  expect(posts()).toEqual([])
})
