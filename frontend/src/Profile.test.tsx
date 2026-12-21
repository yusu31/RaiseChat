import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Me } from './api.ts'
import Profile from './Profile.tsx'

// 描き直しそのものは stripMetadata.test.ts で確かめる。ここは、描き直した物を送ることだけを見る
vi.mock('./stripMetadata.ts', () => ({
  stripMetadata: (file: File) => Promise.resolve(new File(['clean'], file.name, { type: file.type })),
}))

type Call = { method: string; path: string; body: unknown; type: string | null }
let calls: Call[] = []
let failWith: { status: number; detail: string } | null = null

const me: Me = { loginId: 'yamada', displayName: '山田', statusText: null, hasAvatar: false }

beforeEach(() => {
  calls = []
  failWith = null
  document.cookie = 'XSRF-TOKEN=token-1'
  vi.stubGlobal('fetch', (path: string, init: RequestInit = {}) => {
    const body = typeof init.body === 'string' ? (JSON.parse(init.body) as object) : init.body
    calls.push({ method: init.method ?? 'GET', path, body, type: new Headers(init.headers).get('Content-Type') })
    if (failWith) {
      return Promise.resolve(new Response(JSON.stringify({ detail: failWith.detail }), { status: failWith.status }))
    }
    const saved = path === '/api/me/avatar' ? { ...me, hasAvatar: true } : { ...me, ...(body as object) }
    return Promise.resolve(new Response(JSON.stringify(saved)))
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function Screen() {
  const [state, setState] = useState(me)
  return <Profile me={state} onChange={setState} />
}

const open = () =>
  render(
    <MemoryRouter>
      <Screen />
    </MemoryRouter>,
  )

const choose = (file: File) => fireEvent.change(screen.getByLabelText(/画像を選ぶ/), { target: { files: [file] } })

test('アバターが無ければ、既定の画像を出す', () => {
  open()
  expect(screen.getByRole('img', { name: '既定のアバター' })).toBeTruthy()
})

test('表示名とステータスを保存する', async () => {
  open()
  fireEvent.change(screen.getByLabelText(/表示名/), { target: { value: '山田太郎' } })
  fireEvent.change(screen.getByLabelText(/ステータス/), { target: { value: '会議中' } })
  fireEvent.click(screen.getByRole('button', { name: '保存する' }))
  expect((await screen.findByRole('status')).textContent).toBe('保存しました')
  expect(calls).toEqual([
    {
      method: 'PATCH',
      path: '/api/me/profile',
      body: { displayName: '山田太郎', statusText: '会議中' },
      type: 'application/json',
    },
  ])
})

test('保存に失敗したら理由を出し、成功の表示は出さない', async () => {
  failWith = { status: 400, detail: '表示名は 1〜30 文字で入力してください' }
  open()
  fireEvent.click(screen.getByRole('button', { name: '保存する' }))
  expect((await screen.findByRole('alert')).textContent).toBe('表示名は 1〜30 文字で入力してください')
  expect(screen.queryByRole('status')).toBeNull()
})

test('画像を選ぶと multipart で送り、画像が表示される', async () => {
  open()
  choose(new File(['x'], 'a.png', { type: 'image/png' }))
  const image = await screen.findByRole('img', { name: '自分のアバター' })
  expect(image.getAttribute('src')).toMatch(/^\/api\/users\/yamada\/avatar\?v=/)
  expect(calls[0].method).toBe('PUT')
  expect(calls[0].body).toBeInstanceOf(FormData)
  expect(await ((calls[0].body as FormData).get('file') as File).text()).toBe('clean')
  // 区切りの文字列はブラウザが付けるので、こちらでは指定しない
  expect(calls[0].type).toBeNull()
})

test('10MB を超える画像は、送らずに理由を出す', async () => {
  open()
  choose(new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'a.png', { type: 'image/png' }))
  await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('ファイルは 10MB までです'))
  expect(calls).toEqual([])
})

test('保存の表示はボタンの下に取ってある場所に出し、ボタンを動かさない', async () => {
  open()
  const button = screen.getByRole('button', { name: '保存する' })
  const slot = button.nextElementSibling
  expect(slot?.className).toBe('form-result')
  fireEvent.click(button)
  expect(slot?.contains(await screen.findByRole('status'))).toBe(true)
})
