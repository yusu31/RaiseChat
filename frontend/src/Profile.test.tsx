import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useState } from 'react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Me } from './api.ts'
import Profile from './Profile.tsx'

// 描き直しそのものは stripMetadata.test.ts で確かめる。ここは、描き直した物を送ることだけを見る
vi.mock('./stripMetadata.ts', () => ({
  stripMetadata: (file: File) => Promise.resolve(new File(['clean'], file.name, { type: file.type })),
}))

// 切り抜きの部品は jsdom で動かないので、範囲を決め終えた知らせだけを出す代役にする。描くことは cropImage.test.ts で確かめる
const AREA = { x: 10, y: 20, width: 300, height: 300 }
vi.mock('react-easy-crop', () => ({
  default: ({ onCropComplete }: { onCropComplete: (area: unknown, pixels: unknown) => void }) => (
    <button type="button" onClick={() => onCropComplete({}, AREA)}>
      範囲を決める（代役）
    </button>
  ),
}))
const cropped = vi.fn<(file: File, area: unknown) => Promise<File>>((file) =>
  Promise.resolve(new File(['cropped'], file.name, { type: file.type })))
vi.mock('./cropImage.ts', () => ({ cropImage: (file: File, area: unknown) => cropped(file, area) }))

type Call = { method: string; path: string; body: unknown; type: string | null }
let calls: Call[] = []
let failWith: { status: number; detail: string } | null = null

const me: Me = { loginId: 'yamada', displayName: '山田', statusText: null, hasAvatar: false }

beforeEach(() => {
  cropped.mockClear()
  // jsdom には画像を開く URL を作る機能が無い
  URL.createObjectURL = () => 'blob:picked'
  URL.revokeObjectURL = () => {}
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

test('画像を選ぶと切り抜きの窓が開き、決めた範囲の画像を multipart で送って表示する', async () => {
  open()
  const file = new File(['x'], 'a.png', { type: 'image/png' })
  choose(file)
  const dialog = await screen.findByRole('dialog', { name: '画像の範囲を決める' })
  expect(within(dialog).getByRole('slider', { name: '拡大' }).getAttribute('max')).toBe('10')
  expect(calls).toEqual([])
  fireEvent.click(within(dialog).getByRole('button', { name: '範囲を決める（代役）' }))
  fireEvent.click(within(dialog).getByRole('button', { name: 'この範囲で使う' }))
  const image = await screen.findByRole('img', { name: '自分のアバター' })
  expect(image.getAttribute('src')).toMatch(/^\/api\/users\/yamada\/avatar\?v=/)
  expect(calls[0].method).toBe('PUT')
  expect(calls[0].body).toBeInstanceOf(FormData)
  expect(cropped).toHaveBeenCalledWith(file, AREA)
  expect(await ((calls[0].body as FormData).get('file') as File).text()).toBe('cropped')
  expect(screen.queryByRole('dialog')).toBeNull()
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

test('切り抜きをやめたら送らず、同じ画像をもう一度選べる', async () => {
  open()
  choose(new File(['x'], 'a.png', { type: 'image/png' }))
  const dialog = await screen.findByRole('dialog', { name: '画像の範囲を決める' })
  fireEvent.click(within(dialog).getByRole('button', { name: 'やめる' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(calls).toEqual([])
  expect(screen.getByLabelText<HTMLInputElement>(/画像を選ぶ/).value).toBe('')
})

test('GIF は動きを残すため、切り抜かずにそのまま送る', async () => {
  open()
  choose(new File(['x'], 'a.gif', { type: 'image/gif' }))
  await waitFor(() => expect(calls).toHaveLength(1))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(cropped).not.toHaveBeenCalled()
})

test('切り抜きに失敗したら、窓の中に理由を出し、送らずにもう一度押せる', async () => {
  cropped.mockRejectedValueOnce(new Error('画像を読み込めませんでした'))
  open()
  choose(new File(['x'], 'a.png', { type: 'image/png' }))
  const dialog = await screen.findByRole('dialog', { name: '画像の範囲を決める' })
  fireEvent.click(within(dialog).getByRole('button', { name: '範囲を決める（代役）' }))
  fireEvent.click(within(dialog).getByRole('button', { name: 'この範囲で使う' }))
  expect((await within(dialog).findByRole('alert')).textContent).toBe('画像を読み込めませんでした')
  expect(calls).toEqual([])
  expect(within(dialog).getByRole('button', { name: 'この範囲で使う' }).hasAttribute('disabled')).toBe(false)
})
