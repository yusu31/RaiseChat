import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App.tsx'

vi.mock('./realtime.ts', () => ({ connectRealtime: () => ({ setChannels: () => {}, close: () => {}, typing: () => {} }) }))

const me = { loginId: 'yamada', displayName: '山田', statusText: '会議中', hasAvatar: false }
type Ws = { id: number; name: string; isOwner: boolean; icon?: string; color?: string }
let workspaces: Ws[] = []
let patched: { path: string; body: unknown }[] = []
let posted: unknown[] = []
let failWith: string | null = null
let channelsGate = Promise.resolve()
let channels: { id: number; name: string; kind: string }[] = []

beforeEach(() => {
  workspaces = []
  posted = []
  patched = []
  failWith = null
  channelsGate = Promise.resolve()
  channels = []
  document.cookie = 'XSRF-TOKEN=token-1'
  vi.stubGlobal('fetch', (path: string, init: RequestInit = {}) => {
    const reply = (status: number, data: unknown) => Promise.resolve(new Response(JSON.stringify(data), { status }))
    if (path === '/api/me') return reply(200, me)
    if (path === '/api/workspaces' && init.method === 'POST') {
      const body = JSON.parse(init.body as string) as { name: string }
      posted.push(body)
      if (failWith) return reply(400, { errors: [{ message: failWith }] })
      const created = { id: 9, name: body.name, isOwner: true }
      workspaces = [...workspaces, created]
      return reply(201, created)
    }
    if (init.method === 'PATCH' && /^\/api\/workspaces\/\d+$/.test(path)) {
      const body = JSON.parse(init.body as string) as { icon: string; color: string }
      patched.push({ path, body })
      if (failWith) return reply(400, { errors: [{ message: failWith }] })
      const id = Number(path.split('/').pop())
      workspaces = workspaces.map((w) => (w.id === id ? { ...w, ...body } : w))
      return reply(200, workspaces.find((w) => w.id === id))
    }
    if (path.endsWith('/channels')) return channelsGate.then(() => reply(200, channels))
    return reply(200, workspaces)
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

const select = () => screen.findByLabelText<HTMLSelectElement>('ワークスペース')

function createFromDialog(name: string) {
  const dialog = screen.getByRole('dialog')
  fireEvent.change(within(dialog).getByLabelText(/名前/), { target: { value: name } })
  fireEvent.click(within(dialog).getByRole('button', { name: '作る' }))
}

test('1 つも無ければ案内を出し、作るとそのワークスペースに移る', async () => {
  open('/')
  fireEvent.click(await screen.findByRole('button', { name: 'ワークスペースを作る' }))
  createFromDialog('開発チーム')
  expect(await screen.findByRole('heading', { name: '開発チーム' })).toBeTruthy()
  expect(posted).toEqual([{ name: '開発チーム' }])
  expect((await select()).value).toBe('9')
  expect(screen.queryByRole('dialog')).toBeNull()
})

test('作れなかったら窓の中に理由を出し、窓は閉じない', async () => {
  failWith = '名前は 1〜30 文字で入力してください'
  open('/')
  fireEvent.click(await screen.findByRole('button', { name: 'ワークスペースを作る' }))
  createFromDialog(' ')
  expect((await within(screen.getByRole('dialog')).findByRole('alert')).textContent).toBe(failWith)
})

test('左の一覧で切り替えられる', async () => {
  workspaces = [
    { id: 1, name: '開発チーム', isOwner: true },
    { id: 2, name: '勉強会', isOwner: false },
  ]
  open('/')
  expect(await screen.findByRole('heading', { name: '開発チーム' })).toBeTruthy()
  fireEvent.change(await select(), { target: { value: '2' } })
  expect(await screen.findByRole('heading', { name: '勉強会' })).toBeTruthy()
})

test('切り替えの欄から作る窓を開ける。取りやめると何も送らない', async () => {
  workspaces = [{ id: 1, name: '開発チーム', isOwner: true }]
  open('/')
  fireEvent.change(await select(), { target: { value: 'new' } })
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'やめる' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(posted).toEqual([])
})

test('入っていない番号を開くと、理由を出して最初の場所に移る', async () => {
  workspaces = [{ id: 1, name: '開発チーム', isOwner: true }]
  open('/w/999')
  expect((await screen.findByRole('status')).textContent).toBe('この場所は見られなくなりました')
  expect(screen.getByRole('heading', { name: '開発チーム' })).toBeTruthy()
})

test('狭い幅で開いたメニューは、外側を押すと閉じる', async () => {
  workspaces = [{ id: 1, name: '開発チーム', isOwner: true }]
  open('/')
  fireEvent.click(await screen.findByRole('button', { name: 'メニュー' }))
  fireEvent.click(screen.getByRole('button', { name: 'メニューを閉じる' }))
  expect(screen.queryByRole('button', { name: 'メニューを閉じる' })).toBeNull()
})

test('狭い幅で切り替えても一覧は開いたままで、行き先を押すと閉じる', async () => {
  workspaces = [
    { id: 1, name: '開発チーム', isOwner: true },
    { id: 2, name: '勉強会', isOwner: false },
  ]
  open('/')
  fireEvent.click(await screen.findByRole('button', { name: 'メニュー' }))
  fireEvent.change(await select(), { target: { value: '2' } })
  expect(await screen.findByRole('heading', { name: '勉強会' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'メニューを閉じる' })).toBeTruthy()
  fireEvent.click(screen.getByRole('link', { name: 'メンバー' }))
  expect(screen.queryByRole('button', { name: 'メニューを閉じる' })).toBeNull()
})

const lampColor = () => (document.querySelector('.wsrow .lamp') as HTMLElement).style.getPropertyValue('--c')

test('オーナーにだけ「アイコンを編集」が出る', async () => {
  workspaces = [
    { id: 1, name: '開発チーム', isOwner: true },
    { id: 2, name: '勉強会', isOwner: false },
  ]
  open('/w/2')
  expect(await screen.findByRole('heading', { name: '勉強会' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'アイコンを編集' })).toBeNull()
  fireEvent.change(await select(), { target: { value: '1' } })
  expect(await screen.findByRole('button', { name: 'アイコンを編集' })).toBeTruthy()
})

test('札で種類を切り替え、絵と色を選んで保存すると左の顔が変わる', async () => {
  workspaces = [{ id: 1, name: '開発チーム', isOwner: true }]
  open('/')
  expect(await screen.findByRole('heading', { name: '開発チーム' })).toBeTruthy()
  expect(lampColor()).toBe('#69caff')
  fireEvent.click(screen.getByRole('button', { name: 'アイコンを編集' }))
  const dialog = screen.getByRole('dialog')
  expect(within(dialog).getByRole('button', { name: '開発' })).toBeTruthy()
  fireEvent.click(within(dialog).getByRole('tab', { name: '趣味' }))
  expect(within(dialog).queryByRole('button', { name: '開発' })).toBeNull()
  fireEvent.click(within(dialog).getByRole('button', { name: '音楽' }))
  fireEvent.click(within(dialog).getByRole('button', { name: '桜' }))
  expect(within(dialog).getByRole('button', { name: '音楽' }).getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(within(dialog).getByRole('button', { name: '保存する' }))
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(patched).toEqual([{ path: '/api/workspaces/1', body: { icon: 'music', color: 'sakura' } }])
  expect(lampColor()).toBe('#f597b6')
})

test('やめると何も送らず、保存に失敗したら窓の中に理由を出す', async () => {
  workspaces = [{ id: 1, name: '開発チーム', isOwner: true }]
  open('/')
  fireEvent.click(await screen.findByRole('button', { name: 'アイコンを編集' }))
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'やめる' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(patched).toEqual([])

  failWith = 'オーナーだけができる操作です'
  fireEvent.click(screen.getByRole('button', { name: 'アイコンを編集' }))
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '保存する' }))
  expect((await within(screen.getByRole('dialog')).findByRole('alert')).textContent).toBe(failWith)
  expect(lampColor()).toBe('#69caff')
})

test('どの種類も 12 個で、横にスクロールしても種類が移る', async () => {
  workspaces = [{ id: 1, name: '開発チーム', isOwner: true }]
  open('/')
  fireEvent.click(await screen.findByRole('button', { name: 'アイコンを編集' }))
  const dialog = screen.getByRole('dialog')
  for (const tab of within(dialog).getAllByRole('tab')) {
    fireEvent.click(tab)
    const picks = within(dialog).getByRole('group', { name: `${tab.textContent}の絵` })
    expect(within(picks).getAllByRole('button')).toHaveLength(12)
  }
  const pages = dialog.querySelector('.pages') as HTMLElement
  Object.defineProperty(pages, 'clientWidth', { value: 400 })
  pages.scrollLeft = 1200
  fireEvent.scroll(pages)
  expect(within(dialog).getByRole('tab', { name: '趣味' }).getAttribute('aria-selected')).toBe('true')
  expect(within(dialog).getByRole('button', { name: '音楽' })).toBeTruthy()
})

test('知らない絵の名前でも既定の絵で出て、画面は壊れない', async () => {
  workspaces = [{ id: 1, name: '開発チーム', isOwner: true, icon: 'no-such-icon', color: 'unknown' }]
  open('/')
  expect(await screen.findByRole('heading', { name: '開発チーム' })).toBeTruthy()
  expect(lampColor()).toBe('#69caff')
})

// #161: 読み込みが終わった時点で一覧を作り直すと、先に見えていたボタンを押しても何も起きない
test('開いた直後に見えたボタンは、一覧の読み込みが終わっても同じまま押せる', async () => {
  workspaces = [{ id: 1, name: '開発チーム', isOwner: true }]
  channels = [{ id: 10, name: '雑談', kind: 'PUBLIC' }]
  let load = () => {}
  channelsGate = new Promise((resolve) => (load = resolve))
  open('/w/1')
  const button = await screen.findByRole('button', { name: 'アイコンを編集' })
  load()
  await screen.findByRole('link', { name: '# 雑談' })
  expect(button.isConnected).toBe(true)
  fireEvent.click(button)
  expect(screen.getByRole('dialog')).toBeTruthy()
})
