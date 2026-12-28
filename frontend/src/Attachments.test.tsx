import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import type { Message } from './api.ts'
import Composer from './Composer.tsx'
import MessageItem from './MessageItem.tsx'

// jsdom では画像を描き直せないので、呼ばれたことが分かる名前に変える
vi.mock('./stripMetadata.ts', () => ({
  stripMetadata: (file: File) => Promise.resolve(new File([file], `clean-${file.name}`, { type: file.type })),
}))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const message: Message = {
  id: 1,
  channelId: 10,
  author: { loginId: 'sato', displayName: '佐藤', hasAvatar: false },
  body: '',
  createdAt: '2026-12-17T03:00:00Z',
  editedAt: null,
  parentId: null,
  replyCount: 0,
  reactions: [],
  mentions: [],
  attachments: [
    { id: 5, name: '写真.png', contentType: 'image/png', size: 2048 },
    { id: 6, name: '動画.mp4', contentType: 'video/mp4', size: 100 },
    { id: 7, name: '資料.pdf', contentType: 'application/pdf', size: 3 * 1024 * 1024 },
    { id: 8, name: '表.xlsx', contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', size: 2048 },
  ],
}

test('画像は表示し、動画はその場で再生でき、PDF は開くこともダウンロードもでき、ほかはダウンロードする', () => {
  const { container } = render(<MessageItem message={message} loginId="yamada" onChanged={vi.fn()} onRemoved={vi.fn()} />)
  expect(screen.getByRole('img', { name: '写真.png' }).getAttribute('src')).toBe('/api/attachments/5')
  expect(container.querySelector('video')?.getAttribute('src')).toBe('/api/attachments/6')
  expect(container.querySelector('video')?.hasAttribute('controls')).toBe(true)
  const preview = screen.getByRole('link', { name: '資料.pdf（3.0 MB）' })
  expect(preview.getAttribute('href')).toBe('/api/attachments/7?preview=true')
  expect(preview.getAttribute('target')).toBe('_blank')
  expect(preview.getAttribute('rel')).toBe('noopener noreferrer')
  expect(preview.hasAttribute('download')).toBe(false)
  const save = screen.getByRole('link', { name: '資料.pdf をダウンロード' })
  expect(save.getAttribute('href')).toBe('/api/attachments/7')
  expect(save.hasAttribute('download')).toBe(true)
  const other = screen.getByRole('link', { name: '表.xlsx（2 KB）' })
  expect(other.getAttribute('href')).toBe('/api/attachments/8')
  expect(other.hasAttribute('download')).toBe(true)
  expect(screen.queryByRole('link', { name: '表.xlsx をダウンロード' })).toBeNull()
})

const stubPost = (status = 201) => {
  const forms: FormData[] = []
  document.cookie = 'XSRF-TOKEN=token-1'
  vi.stubGlobal('fetch', (_path: string, init: RequestInit) => {
    forms.push(init.body as FormData)
    const data = status === 201 ? message : { detail: 'ファイルは 10MB までです' }
    return Promise.resolve(new Response(JSON.stringify(data), { status }))
  })
  return forms
}

const choose = (...names: string[]) =>
  fireEvent.change(screen.getByLabelText('ファイルを添付'), {
    target: { files: names.map((n) => new File(['x'], n, { type: n.endsWith('.png') ? 'image/png' : 'application/pdf' })) },
  })

test('本文が無くても添付を送れる。画像は付帯情報を落としてから送り、送ったら選択は空になる', async () => {
  const forms = stubPost()
  const onSent = vi.fn()
  render(<Composer channelId={10} label="メッセージ" attachable onSent={onSent} />)
  choose('a.png', 'b.pdf', 'c.pdf')
  fireEvent.click(screen.getByRole('button', { name: 'c.pdf を外す' }))
  fireEvent.click(screen.getByRole('button', { name: '送信' }))
  await vi.waitFor(() => expect(onSent).toHaveBeenCalled())
  expect(forms[0].get('body')).toBe('')
  expect(forms[0].getAll('files').map((f) => (f as File).name)).toEqual(['clean-a.png', 'b.pdf'])
  expect(screen.queryByText('b.pdf')).toBeNull()
})

test('6 つ以上と 10MB 超えは送らずに理由を出し、失敗したら選択を残す', async () => {
  const forms = stubPost(413)
  render(<Composer channelId={10} label="メッセージ" attachable onSent={vi.fn()} />)
  choose('1.pdf', '2.pdf', '3.pdf', '4.pdf', '5.pdf', '6.pdf')
  expect(screen.getByRole('alert').textContent).toBe('添付は 5 つまでです')
  const big = new File(['x'], 'big.pdf')
  Object.defineProperty(big, 'size', { value: 10 * 1024 * 1024 + 1 })
  fireEvent.change(screen.getByLabelText('ファイルを添付'), { target: { files: [big] } })
  expect(screen.getByRole('alert').textContent).toBe('ファイルは 10MB までです')
  expect(forms).toHaveLength(0)
  choose('1.pdf')
  fireEvent.click(screen.getByRole('button', { name: '送信' }))
  await screen.findByText('ファイルは 10MB までです')
  expect(screen.getByText('1.pdf')).toBeTruthy()
})

test('返信の入力欄には添付が無い', () => {
  render(<Composer channelId={10} parentId={1} label="返信" onSent={vi.fn()} />)
  expect(screen.queryByLabelText('ファイルを添付')).toBeNull()
})
