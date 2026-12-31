import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App.tsx'
import { toneOf } from './avatarFace.ts'
import type { Message } from './api.ts'
import type { RealtimeEvent } from './realtime.ts'

let emit: (event: RealtimeEvent) => void
let subscribed: number[] = []
let closed = false
vi.mock('./realtime.ts', () => ({
  connectRealtime: (onEvent: (event: RealtimeEvent) => void) => {
    emit = onEvent
    closed = false
    return {
      setChannels: (ids: number[]) => (subscribed = ids),
      typing: () => {},
      close: () => (closed = true),
    }
  },
}))

const me = { loginId: 'yamada', displayName: '山田', statusText: null, hasAvatar: false }
let stored: Message[] = []
let replies: Message[] = []
let channels = [{ id: 10, name: '雑談', kind: 'PUBLIC' }]
let sent: string[] = []
let failWith: string | null = null
// 一覧の読み込みを止めておく（答えの中身は呼ばれた時点の stored）
let holdList: Promise<void> | null = null
let listStarted = 0

const message = (id: number, loginId: string, body: string, editedAt: string | null = null): Message => ({
  id,
  channelId: 10,
  author: { loginId, displayName: loginId, hasAvatar: false },
  body,
  createdAt: '2026-12-17T03:00:00Z',
  editedAt,
  parentId: null,
  replyCount: 0,
  reactions: [],
  mentions: [],
  attachments: [],
})

beforeEach(() => {
  stored = [message(1, 'sato', '<b>こんにちは</b>'), message(2, 'yamada', '自分の投稿')]
  channels = [{ id: 10, name: '雑談', kind: 'PUBLIC' }]
  replies = []
  sent = []
  failWith = null
  holdList = null
  listStarted = 0
  subscribed = []
  document.cookie = 'XSRF-TOKEN=token-1'
  vi.stubGlobal('fetch', (path: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET'
    const reply = (status: number, data?: unknown) =>
      Promise.resolve(new Response(data ? JSON.stringify(data) : null, { status }))
    if (path.endsWith('/unread')) return Promise.resolve(new Response('[]'))
    if (path.endsWith('/read')) return Promise.resolve(new Response(null, { status: 204 }))
    if (path === '/api/me') return reply(200, me)
    if (path === '/api/workspaces') return reply(200, [{ id: 1, name: '開発チーム', isOwner: false }])
    if (path === '/api/workspaces/1/channels') return reply(200, channels)
    if (method === 'GET' && path.endsWith('/replies')) {
      const list = replies
      return holdList ? holdList.then(() => reply(200, list)) : reply(200, list)
    }
    if (path.includes('/reactions/')) {
      sent.push(`${method} ${decodeURIComponent(path)}`)
      return reply(204)
    }
    if (method === 'GET') {
      const before = Number(new URL(path, 'http://x').searchParams.get('before') ?? Infinity)
      const page = stored.filter((m) => m.id < before).reverse().slice(0, 50)
      if (!path.startsWith('/api/channels/10/messages') || !holdList) return reply(200, page)
      listStarted++
      return holdList.then(() => reply(200, page))
    }
    const request = typeof init.body === 'string' ? (JSON.parse(init.body) as { body: string; parentId?: number }) : null
    const body = request?.body ?? ''
    if (request?.parentId) {
      sent.push(`${method} ${path} ${body} → ${request.parentId}`)
      return reply(201, { ...message(101, 'yamada', body), parentId: request.parentId })
    }
    sent.push(`${method} ${path} ${body}`.trim())
    if (failWith) return reply(400, { errors: [{ message: failWith }] })
    if (method === 'POST') return reply(201, message(100, 'yamada', body))
    if (method === 'PATCH') return reply(200, message(2, 'yamada', body, '2026-12-17T04:00:00Z'))
    return reply(204)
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

const item = async (text: string) => (await screen.findByText(text)).closest('li')!
const input = () => screen.getByLabelText<HTMLTextAreaElement>('メッセージ')
const texts = () =>
  [...document.querySelectorAll('.chat .log li .body')].map((body) => body.textContent)

test('古い順に出て、HTML は文字のまま。自分の投稿にだけ編集と削除', async () => {
  open()
  await item('自分の投稿')
  expect(texts()).toEqual(['<b>こんにちは</b>', '自分の投稿'])
  const others = within(await item('<b>こんにちは</b>'))
  expect(others.queryByRole('button', { name: '編集' })).toBeNull()
  expect(others.queryByRole('button', { name: '削除' })).toBeNull()
  expect(within(await item('自分の投稿')).getByRole('button', { name: '編集' })).toBeTruthy()
  expect(subscribed).toEqual([10])
})

const plane = () => screen.getByRole('button', { name: '送信' }).querySelector('svg')!

test('送れたときだけ紙飛行機が飛ぶ', async () => {
  failWith = '送れません'
  open()
  await item('自分の投稿')
  fireEvent.change(input(), { target: { value: 'はじめまして' } })
  fireEvent.click(screen.getByRole('button', { name: '送信' }))
  await screen.findByRole('alert')
  expect(plane().classList.contains('fly')).toBe(false)
  failWith = null
  fireEvent.click(screen.getByRole('button', { name: '送信' }))
  await item('はじめまして')
  expect(plane().classList.contains('fly')).toBe(true)
})

test('送ると 1 件だけ増えて、入力欄が空になる', async () => {
  open()
  await item('自分の投稿')
  fireEvent.change(input(), { target: { value: 'はじめまして' } })
  fireEvent.click(screen.getByRole('button', { name: '送信' }))
  await item('はじめまして')
  // 配信が後から届いても増えない
  act(() =>
    emit({ type: 'MESSAGE_CREATED', channelId: 10, messageId: 100, message: message(100, 'yamada', 'はじめまして') }),
  )
  expect(screen.getAllByText('はじめまして')).toHaveLength(1)
  expect(input().value).toBe('')
  expect(sent).toEqual(['POST /api/channels/10/messages はじめまして'])
})

test('送れなかったら理由を出して、入力は消さない', async () => {
  open()
  await item('自分の投稿')
  failWith = '本文は 1〜4,000 文字で入力してください'
  fireEvent.change(input(), { target: { value: '長い文' } })
  fireEvent.click(screen.getByRole('button', { name: '送信' }))
  expect((await screen.findByRole('alert')).textContent).toBe(failWith)
  expect(input().value).toBe('長い文')
})

test('届いた追加・編集・削除を、再読み込みなしで反映する。他のチャンネルの分は出さない', async () => {
  open()
  await item('自分の投稿')
  act(() => emit({ type: 'MESSAGE_CREATED', channelId: 10, messageId: 3, message: message(3, 'sato', '届いた') }))
  act(() =>
    emit({
      type: 'MESSAGE_CREATED',
      channelId: 11,
      messageId: 4,
      message: { ...message(4, 'sato', '別の場所'), channelId: 11 },
    }),
  )
  expect(texts()).toEqual(['<b>こんにちは</b>', '自分の投稿', '届いた'])
  act(() =>
    emit({
      type: 'MESSAGE_UPDATED',
      channelId: 10,
      messageId: 3,
      message: message(3, 'sato', '直した', '2026-12-17T04:00:00Z'),
    }),
  )
  expect((await item('直した')).textContent).toContain('編集済み')
  act(() => emit({ type: 'MESSAGE_DELETED', channelId: 10, messageId: 3 }))
  expect(screen.queryByText('直した')).toBeNull()
})

test('編集して保存すると「編集済み」になる', async () => {
  open()
  fireEvent.click(within(await item('自分の投稿')).getByRole('button', { name: '編集' }))
  fireEvent.change(screen.getByLabelText('本文を編集'), { target: { value: '直した自分の投稿' } })
  fireEvent.click(screen.getByRole('button', { name: '保存' }))
  await screen.findByText('（編集済み）')
  expect(screen.queryByLabelText('本文を編集')).toBeNull()
  expect((await item('直した自分の投稿')).textContent).toContain('編集済み')
  expect(sent).toEqual(['PATCH /api/messages/2 直した自分の投稿'])
})

test('削除は確かめてから送る', async () => {
  open()
  fireEvent.click(within(await item('自分の投稿')).getByRole('button', { name: '削除' }))
  expect(sent).toEqual([])
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '削除する' }))
  await vi.waitFor(() => expect(screen.queryByText('自分の投稿')).toBeNull())
  expect(sent).toEqual(['DELETE /api/messages/2'])
})

test('50 件あれば前を読み込める', async () => {
  stored = Array.from({ length: 52 }, (_, i) => message(i + 1, 'sato', `m${i + 1}`))
  open()
  await item('m52')
  expect(screen.queryByText('m2')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: '前のメッセージを読み込む' }))
  await item('m1')
  expect(texts()).toHaveLength(52)
  expect(screen.queryByRole('button', { name: '前のメッセージを読み込む' })).toBeNull()
})

test('つなぎ直したら、切れていた間の分を取り直す', async () => {
  open()
  await item('自分の投稿')
  stored = [...stored, message(3, 'sato', '切れていた間の分')]
  act(() => emit({ type: 'CONNECTED' }))
  expect(await item('切れていた間の分')).toBeTruthy()
})

test('一覧の読み込みの途中に届いた投稿・編集・削除も、読み込みの後の一覧に出る（#112）', async () => {
  let release = () => {}
  holdList = new Promise((resolve) => (release = resolve))
  open()
  await vi.waitFor(() => expect(listStarted).toBeGreaterThan(0))
  // 読み込みの答えは、この 3 つより前の時点の中身
  act(() => emit({ type: 'MESSAGE_CREATED', channelId: 10, messageId: 3, message: message(3, 'sato', '読み込み中の新着') }))
  act(() =>
    emit({ type: 'MESSAGE_UPDATED', channelId: 10, messageId: 1, message: message(1, 'sato', '直した挨拶', '2026-12-17T04:00:00Z') }),
  )
  act(() => emit({ type: 'MESSAGE_DELETED', channelId: 10, messageId: 2 }))
  // 他のチャンネルの分は混ぜない
  act(() => emit({ type: 'MESSAGE_CREATED', channelId: 11, messageId: 4, message: message(4, 'sato', '別のチャンネル') }))
  await act(async () => {
    release()
    await holdList
  })
  expect(texts()).toEqual(['直した挨拶', '読み込み中の新着'])
})

test('購読の受け付けの知らせが来たら、そのチャンネルだけ取り直す（#112）', async () => {
  open()
  await item('自分の投稿')
  stored = [...stored, message(3, 'sato', '参加の直後の分')]
  act(() => emit({ type: 'SUBSCRIBED', channelIds: [11] }))
  // 他のチャンネルの知らせでは取り直さない
  await new Promise((resolve) => setTimeout(resolve, 50))
  expect(screen.queryByText('参加の直後の分')).toBeNull()
  act(() => emit({ type: 'SUBSCRIBED', channelIds: [10] }))
  expect(await item('参加の直後の分')).toBeTruthy()
})

test('招待の知らせで、チャンネルの一覧を取り直す', async () => {
  open()
  await item('自分の投稿')
  channels = [...channels, { id: 11, name: '招かれた', kind: 'PRIVATE' }]
  act(() => emit({ type: 'MEMBERSHIP_CHANGED' }))
  expect(await screen.findByRole('link', { name: '🔒 招かれた' })).toBeTruthy()
  await vi.waitFor(() => expect(subscribed).toEqual([10, 11]))
})

test('ログアウトすると接続を閉じる', async () => {
  open()
  await item('自分の投稿')
  fireEvent.click(screen.getByRole('button', { name: 'ログアウト' }))
  await vi.waitFor(() => expect(closed).toBe(true))
})

test('Enter で送り、日本語の変換中の Enter と Shift+Enter では送らない', async () => {
  open()
  await item('自分の投稿')
  fireEvent.change(input(), { target: { value: 'へんかん' } })
  fireEvent.keyDown(input(), { key: 'Enter', isComposing: true })
  fireEvent.keyDown(input(), { key: 'Enter', shiftKey: true })
  expect(sent).toEqual([])
  fireEvent.keyDown(input(), { key: 'Enter' })
  await item('へんかん')
  expect(sent).toEqual(['POST /api/channels/10/messages へんかん'])
})

const thread = () => within(screen.getByRole('region', { name: 'スレッド' }))

test('返信を開くと親と返信が出て、スレッドへ送れる。返信には返信ボタンが無い', async () => {
  stored = [{ ...message(1, 'sato', '親の投稿'), replyCount: 1 }]
  replies = [{ ...message(3, 'sato', '最初の返信'), parentId: 1 }]
  open()
  fireEvent.click(within(await item('親の投稿')).getByRole('button', { name: '返信 1 件' }))
  await screen.findByText('最初の返信')
  expect(thread().getByText('親の投稿')).toBeTruthy()
  expect(within(await item('最初の返信')).queryByRole('button', { name: /返信/ })).toBeNull()
  fireEvent.change(thread().getByLabelText('返信'), { target: { value: '二つ目' } })
  fireEvent.click(thread().getByRole('button', { name: '送信' }))
  await screen.findByText('二つ目')
  expect(sent).toEqual(['POST /api/channels/10/messages 二つ目 → 1'])
  expect(texts()).toEqual(['親の投稿'])
  fireEvent.click(thread().getByRole('button', { name: '閉じる' }))
  expect(screen.queryByRole('region', { name: 'スレッド' })).toBeNull()
})

test('購読の受け付けの知らせが来たら、開いているスレッドも取り直す。他のチャンネルでは取り直さない（#112）', async () => {
  stored = [message(1, 'sato', '親の投稿')]
  open()
  fireEvent.click(within(await item('親の投稿')).getByRole('button', { name: '返信' }))
  await screen.findByRole('region', { name: 'スレッド' })
  replies = [{ ...message(3, 'sato', '参加の直後の返信'), parentId: 1 }]
  act(() => emit({ type: 'SUBSCRIBED', channelIds: [11] }))
  await new Promise((resolve) => setTimeout(resolve, 50))
  expect(screen.queryByText('参加の直後の返信')).toBeNull()
  act(() => emit({ type: 'SUBSCRIBED', channelIds: [10] }))
  expect(await thread().findByText('参加の直後の返信')).toBeTruthy()
})

test('スレッドの読み込みの途中に届いた返信も、読み込みの後に出る（#112）', async () => {
  stored = [message(1, 'sato', '親の投稿')]
  open()
  const parentItem = await item('親の投稿')
  let release = () => {}
  holdList = new Promise((resolve) => (release = resolve))
  fireEvent.click(within(parentItem).getByRole('button', { name: '返信' }))
  await screen.findByRole('region', { name: 'スレッド' })
  const child = { ...message(3, 'sato', '読み込み中の返信'), parentId: 1 }
  act(() => emit({ type: 'MESSAGE_CREATED', channelId: 10, messageId: 3, message: child }))
  // 読み込みの答えが反映されるまで待ってから見る（答えで置きかわって消えないこと）
  await act(async () => {
    release()
    await holdList
  })
  expect(thread().getByText('読み込み中の返信')).toBeTruthy()
  expect(texts()).toEqual(['親の投稿'])
})

test('届いた返信はスレッドに出て一覧には出ず、返信の数が変わる。親が消えたら閉じる', async () => {
  stored = [message(1, 'sato', '親の投稿')]
  open()
  fireEvent.click(within(await item('親の投稿')).getByRole('button', { name: '返信' }))
  await screen.findByRole('region', { name: 'スレッド' })
  const child = { ...message(3, 'sato', '届いた返信'), parentId: 1 }
  act(() => emit({ type: 'MESSAGE_CREATED', channelId: 10, messageId: 3, message: child }))
  act(() => emit({ type: 'REPLY_COUNT_CHANGED', channelId: 10, messageId: 1, replyCount: 1 }))
  expect(thread().getByText('届いた返信')).toBeTruthy()
  expect(texts()).toEqual(['親の投稿'])
  expect(screen.getByRole('button', { name: '返信 1 件' })).toBeTruthy()
  act(() => emit({ type: 'MESSAGE_DELETED', channelId: 10, messageId: 1 }))
  expect(screen.queryByRole('region', { name: 'スレッド' })).toBeNull()
})

test('リアクションは付け外しでき、届いた変化で数が出る', async () => {
  stored = [{ ...message(1, 'sato', '投稿'), reactions: [{ emoji: '👍', users: ['yamada'] }] }]
  open()
  const mine = within(await item('投稿')).getByRole('button', { name: '👍 1' })
  expect(mine.getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(mine)
  fireEvent.click(within(await item('投稿')).getByRole('button', { name: '🎉' }))
  await vi.waitFor(() =>
    expect(sent).toEqual(['DELETE /api/messages/1/reactions/👍', 'PUT /api/messages/1/reactions/🎉']),
  )
  act(() =>
    emit({
      type: 'REACTIONS_CHANGED',
      channelId: 10,
      messageId: 1,
      reactions: [{ emoji: '🎉', users: ['sato', 'yamada'] }],
    }),
  )
  expect(screen.getByRole('button', { name: '🎉 2' }).getAttribute('aria-pressed')).toBe('true')
  expect(screen.getByRole('button', { name: '👍' }).getAttribute('aria-pressed')).toBe('false')
})

test('メンションになった ID だけを強調する', async () => {
  stored = [{ ...message(1, 'sato', '@Yamada と @dare と a@yamada'), mentions: ['yamada'] }]
  open()
  const body = (await item('sato')).querySelector('.body')!
  expect([...body.querySelectorAll('.at')].map((e) => e.textContent)).toEqual(['@Yamada'])
  expect(body.textContent).toBe('@Yamada と @dare と a@yamada')
})

// 12h の形（#108 の 3 本目）。見た目のうち、壊れると困る所（読み上げ・人ごとの色・機械が読む時刻）だけを確かめる
test('行の頭に人ごとの色のアバター。名前と二重に読み上げない。時刻は機械が読める形', async () => {
  open()
  const row = await item('自分の投稿')
  const avatar = row.querySelector<HTMLElement>('.avatar')!
  expect(avatar.getAttribute('aria-hidden')).toBe('true')
  expect(avatar.dataset.tone).toBe(String(toneOf('yamada')))
  expect(row.querySelector('time')?.getAttribute('datetime')).toBe('2026-12-17T03:00:00Z')
})

test('返信・編集・削除・添付は名前つきのアイコン。送信は文字も残す', async () => {
  open()
  const mine = within(await item('自分の投稿'))
  for (const name of ['返信', '編集', '削除']) {
    const button = mine.getByRole('button', { name })
    expect(button.querySelector('svg'), name).toBeTruthy()
    expect(button.getAttribute('title'), name).toBe(name)
  }
  expect(screen.getByLabelText('ファイルを添付').closest('label')!.querySelector('svg')).toBeTruthy()
  expect(screen.getByRole('button', { name: '送信' }).textContent).toBe('送信')
})

// 0 件の画面と小さな動き（C の ③）
test('投稿が無いチャンネルは、見出しと次にすることを出す。届いた 1 通目は動いて入る', async () => {
  stored = []
  open()
  expect(await screen.findByRole('heading', { name: 'まだメッセージがありません' })).toBeTruthy()
  expect(screen.getByText('下の入力欄から、最初のひとことを送れます')).toBeTruthy()
  act(() => emit({ type: 'MESSAGE_CREATED', channelId: 10, messageId: 1, message: message(1, 'sato', '1通目') }))
  expect((await item('1通目')).classList.contains('fresh')).toBe(true)
})

test('開いた時にある投稿と、前を読み込んだ投稿は動かさない。後から届いた投稿だけ動く', async () => {
  stored = Array.from({ length: 52 }, (_, i) => message(i + 1, 'sato', `m${i + 1}`))
  open()
  await item('m52')
  fireEvent.click(screen.getByRole('button', { name: '前のメッセージを読み込む' }))
  await item('m1')
  act(() => emit({ type: 'MESSAGE_CREATED', channelId: 10, messageId: 53, message: message(53, 'sato', '届いた') }))
  expect((await item('届いた')).classList.contains('fresh')).toBe(true)
  expect(document.querySelectorAll('.msg.fresh')).toHaveLength(1)
})

test('自分で付けたリアクションだけが 1 回弾む', async () => {
  stored = [{ ...message(1, 'sato', '投稿'), reactions: [{ emoji: '👍', users: ['yamada'] }] }]
  open()
  expect(within(await item('投稿')).getByRole('button', { name: '👍 1' }).classList.contains('pop')).toBe(false)
  fireEvent.click(within(await item('投稿')).getByRole('button', { name: '🎉' }))
  act(() =>
    emit({
      type: 'REACTIONS_CHANGED',
      channelId: 10,
      messageId: 1,
      reactions: [
        { emoji: '👍', users: ['yamada', 'sato'] },
        { emoji: '🎉', users: ['yamada'] },
      ],
    }),
  )
  const added = screen.getByRole('button', { name: '🎉 1' })
  expect(added.classList.contains('pop')).toBe(true)
  expect(screen.getByRole('button', { name: '👍 2' }).classList.contains('pop')).toBe(false)
  // jsdom には AnimationEvent が無く、React は webkit の名前で待つ
  fireEvent(added, new Event('webkitAnimationEnd', { bubbles: true }))
  expect(added.classList.contains('pop')).toBe(false)
})
