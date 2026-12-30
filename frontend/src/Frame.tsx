import { Compass, LayoutGrid, LogOut, Menu, MessagesSquare, Palette, Plus, UserRound, Users } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useMatch, useNavigate, useParams } from 'react-router'
import EmptyState from './EmptyState.tsx'
import {
  ApiError,
  fetchMe,
  listChannels,
  listDms,
  listMembers,
  listUnread,
  markRead,
  listWorkspaces,
  type Channel,
  type Dm,
  type Me,
  type Member,
  type Unread,
  type Workspace,
} from './api.ts'
import Badge from './Badge.tsx'
import Browse from './Browse.tsx'
import ChannelName from './ChannelName.tsx'
import ChannelPage from './ChannelPage.tsx'
import CreateChannelDialog from './CreateChannelDialog.tsx'
import CreateWorkspaceDialog from './CreateWorkspaceDialog.tsx'
import StyleWorkspaceDialog from './StyleWorkspaceDialog.tsx'
import WorkspaceLamp from './WorkspaceLamp.tsx'
import DmList from './DmList.tsx'
import Members from './Members.tsx'
import Messages, { type Listen } from './Messages.tsx'
import Profile from './Profile.tsx'
import NotificationBanner from './NotificationBanner.tsx'
import { ReadContext } from './read.ts'
import SearchBox from './SearchBox.tsx'
import SearchPage from './SearchPage.tsx'
import SidebarDither from './SidebarDither.tsx'
import { TypingContext } from './typing.ts'
import { connectRealtime, type Realtime, type RealtimeEvent } from './realtime.ts'

type Props = { me: Me; onChange: (me: Me) => void; onLogout: () => void; onExpired: () => void }

const LOST = 'この場所は見られなくなりました'
/** 切れてから知らせを出すまで。すぐに（2 秒後に）つなぎ直せたときは出さない */
const OFFLINE_AFTER = 3000

const permissionNow = () => ('Notification' in window ? Notification.permission : undefined)

/** 本文は載せない（OS の通知欄やロック画面に出さないため） */
function notify(event: Extract<RealtimeEvent, { type: 'MENTIONED' }>, open: (path: string) => void, wsId?: string) {
  if (permissionNow() !== 'granted') return
  const place = event.channelKind === 'DM' ? 'DM' : `#${event.channelName}`
  const notification = new Notification(`${event.from}さんがあなたをメンションしました ${place}`)
  const thread = event.parentId ? `&thread=${event.parentId}` : ''
  notification.onclick = () => {
    window.focus()
    if (wsId) open(`/w/${wsId}/c/${event.channelId}?around=${event.parentId ?? event.messageId}${thread}`)
    notification.close?.()
  }
}

/** 共通の枠（左の一覧＋上の帯）。S-03 以降の画面はこの中に出す（docs/screen-design.md） */
function Frame({ me, onChange, onLogout, onExpired }: Props) {
  const [workspaces, setWorkspaces] = useState<Workspace[]>()
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)
  const [styling, setStyling] = useState(false)
  const [addingChannel, setAddingChannel] = useState(false)
  // いつ（どの画面を開いたとき）取った一覧かを覚えて、古い一覧で「無い」と決めないようにする
  const [channels, setChannels] = useState<{
    workspaceId: string
    key: string
    list: Channel[]
    dms: Dm[]
    members: Member[]
  }>()
  const [channelVersion, setChannelVersion] = useState(0)
  const [unread, setUnread] = useState<{ workspaceId: string; list: Unread[] }>()
  const [unreadVersion, setUnreadVersion] = useState(0)
  const [permission, setPermission] = useState(permissionNow)
  const [offline, setOffline] = useState(false)
  const [online, setOnline] = useState<Record<string, boolean>>({})
  // 一覧を取り直している途中に届いた在席。答えは途中の時点の中身なので、上に重ねる
  const arrivedPresence = useRef<Record<string, boolean>>({})
  const realtime = useRef<Realtime>(undefined)
  const listeners = useRef(new Set<(event: RealtimeEvent) => void>())
  // つながった直後は、一覧を取り直して購読してから、開いている画面に知らせる
  const connected = useRef(false)
  // 開いた画面を覚えておき、移ったら左の一覧（狭い幅）を閉じる。
  // ワークスペースを切り替えたときは、続けて行き先を選べるよう開いたままにする（switch:番号）
  const [menuAt, setMenuAt] = useState<string>()
  const location = useLocation()
  const navigate = useNavigate()
  const current = useMatch('/w/:wsId/*')?.params.wsId
  const menuOpen = menuAt === location.key || (current !== undefined && menuAt === `switch:${current}`)

  const listen = useCallback<Listen>((listener) => {
    listeners.current.add(listener)
    return () => listeners.current.delete(listener)
  }, [])
  const tell = useCallback((event: RealtimeEvent) => listeners.current.forEach((listener) => listener(event)), [])

  // 接続は 1 本を保ったまま、今の画面の行き先を使う
  const onMention = useRef<(event: Extract<RealtimeEvent, { type: 'MENTIONED' }>) => void>(() => {})
  useEffect(() => {
    onMention.current = (event) => notify(event, (path) => void navigate(path), current)
  }, [navigate, current])

  const tellTyping = useCallback((channelId: number) => realtime.current?.typing(channelId), [])

  const read = useCallback((channelId: number, lastMessageId: number) => {
    // 失敗しても画面は使える。数は次に開いたときに直る
    markRead(channelId, lastMessageId).then(
      () => setUnreadVersion((v) => v + 1),
      () => {},
    )
  }, [])

  const expire = useRef(onExpired)
  useEffect(() => {
    expire.current = onExpired
  }, [onExpired])

  useEffect(() => {
    let timer: number | undefined
    const connection = connectRealtime((event) => {
      if (event.type === 'DISCONNECTED') {
        timer ??= window.setTimeout(() => setOffline(true), OFFLINE_AFTER)
        // サーバーが再起動するとログインも消える。そのままでは何度つなぎ直しても断られる（AC-57）
        fetchMe().then(
          (user) => {
            if (!user) expire.current()
          },
          // サーバーに届かない間は、つなぎ直しを待つ
          () => {},
        )
      } else if (event.type === 'CONNECTED') {
        window.clearTimeout(timer)
        timer = undefined
        setOffline(false)
        connected.current = true
        setChannelVersion((v) => v + 1)
      } else if (event.type === 'MEMBERSHIP_CHANGED') setChannelVersion((v) => v + 1)
      else if (event.type === 'PRESENCE_CHANGED') {
        arrivedPresence.current[event.loginId] = event.online
        setOnline((before) => ({ ...before, [event.loginId]: event.online }))
      }
      else {
        // 購読の前に配られた分も未読の数に入れる
        if (['MESSAGE_CREATED', 'MESSAGE_DELETED', 'MENTIONED', 'SUBSCRIBED'].includes(event.type)) setUnreadVersion((v) => v + 1)
        if (event.type === 'MENTIONED') onMention.current(event)
        tell(event)
      }
    })
    realtime.current = connection
    return () => {
      window.clearTimeout(timer)
      connection.close()
    }
  }, [tell])

  useEffect(() => {
    if (!channels) return
    realtime.current?.setChannels(channels.list.map((c) => c.id))
    if (connected.current) {
      connected.current = false
      tell({ type: 'CONNECTED' })
    }
  }, [channels, tell])

  useEffect(() => {
    listWorkspaces().then(setWorkspaces, (e: Error) => setError(e.message))
  }, [])

  // キックされたなどで入れなくなったら、一覧を取り直してから入れる場所へ移る
  const handleLost = useCallback(() => {
    listWorkspaces().then(
      (list) => {
        setWorkspaces(list)
        void navigate('/', { replace: true, state: { notice: LOST } })
      },
      (e: Error) => setError(e.message),
    )
  }, [navigate])

  const isMember = workspaces?.some((w) => String(w.id) === current)

  useEffect(() => {
    if (!current || !isMember) return
    let stale = false
    const id = Number(current)
    arrivedPresence.current = {}
    Promise.all([listChannels(id), listDms(id), listMembers(id)]).then(
      ([list, dms, members]) => {
        if (stale) return
        setChannels({ workspaceId: current, key: location.key, list, dms, members })
        setOnline({ ...Object.fromEntries(members.map((m) => [m.loginId, m.online])), ...arrivedPresence.current })
      },
      (e: Error) => {
        if (stale) return
        if (e instanceof ApiError && e.status === 404) handleLost()
        else setError(e.message)
      },
    )
    return () => {
      stale = true
    }
  }, [current, isMember, location.key, channelVersion, handleLost])

  useEffect(() => {
    if (!current || !isMember) return
    let stale = false
    listUnread(Number(current)).then(
      (list) => {
        if (!stale) setUnread({ workspaceId: current, list })
      },
      () => {},
    )
    return () => {
      stale = true
    }
  }, [current, isMember, location.key, channelVersion, unreadVersion])

  if (error) {
    return (
      <p className="error" role="alert">
        {error}
      </p>
    )
  }
  if (!workspaces) return <p>読み込み中…</p>

  const notice = (location.state as { notice?: string } | null)?.notice
  const first = workspaces[0]
  const currentWorkspace = workspaces.find((w) => String(w.id) === current)
  const loaded = channels && channels.workspaceId === current ? channels : undefined
  const list = loaded?.list
  const counts = unread && unread.workspaceId === current ? unread.list : []
  const showMentions = permission !== 'granted'
  const fresh = list !== undefined && channels?.key === location.key

  function handleSwitch(value: string) {
    if (value === 'new') return setCreating(true)
    if (menuOpen) setMenuAt(`switch:${value}`)
    void navigate(`/w/${value}`)
  }

  function handleCreated(workspace: Workspace) {
    setWorkspaces((list) => [...(list ?? []), workspace])
    setCreating(false)
    void navigate(`/w/${workspace.id}`)
  }

  const page = (title: ReactNode, children: ReactNode) => (
    <>
      <header>
        <button
          type="button"
          className="menu"
          aria-label="メニュー"
          onClick={() => setMenuAt(menuOpen ? undefined : location.key)}
        >
          <Menu aria-hidden className="icon" />
        </button>
        <h1>{title}</h1>
        {currentWorkspace && <SearchBox key={currentWorkspace.id} workspaceId={currentWorkspace.id} />}
      </header>
      {offline && (
        <p className="banner" role="status">
          接続が切れました。つなぎ直しています…
        </p>
      )}
      <NotificationBanner permission={permission} onChange={setPermission} />
      {notice && (
        <p className="banner" role="status">
          {notice}
        </p>
      )}
      {children}
    </>
  )

  return (
    <div className={menuOpen ? 'app nav' : 'app'}>
      <SidebarDither />
      <aside
        className="side"
        onClick={(e) => {
          if ((e.target as Element).closest('a')) setMenuAt(undefined)
        }}
      >
        <div className="wsrow">
        {currentWorkspace && <WorkspaceLamp icon={currentWorkspace.icon} color={currentWorkspace.color} />}
        <select
          aria-label="ワークスペース"
          value={workspaces.some((w) => String(w.id) === current) ? current : ''}
          onChange={(e) => handleSwitch(e.target.value)}
        >
          <option value="" disabled>
            ワークスペースを選ぶ
          </option>
          {workspaces.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
          <option value="new">＋ ワークスペースを作る</option>
        </select>
        </div>
        {currentWorkspace && (
          // key が変わると作り直され、中身が切り替わった動きが出る。最初の読み込みでは変えない
          // （作り直すと、先に見えていたボタンを押しても何も起きない。#161）
          <div className="wsbody" key={channels?.workspaceId ?? current}>
            <h2>チャンネル</h2>
            {list?.map((c) => (
              <NavLink key={c.id} className="item" to={`/w/${current}/c/${c.id}`}>
                <ChannelName channel={c} />
                <Badge count={counts.find((u) => u.channelId === c.id)} mentions={showMentions} />
              </NavLink>
            ))}
            <NavLink className="item" to={`/w/${current}/browse`}>
              <Compass aria-hidden className="icon" />
              公開チャンネルを探す
            </NavLink>
            {currentWorkspace.isOwner && (
              <button type="button" className="item" onClick={() => setAddingChannel(true)}>
                <Plus aria-hidden className="icon" />
                <span className="sr-only">＋</span> チャンネルを追加
              </button>
            )}
            {loaded && (
              <DmList
                key={currentWorkspace.id}
                workspaceId={String(currentWorkspace.id)}
                loginId={me.loginId}
                members={loaded.members}
                dms={loaded.dms}
                unread={counts}
                online={online}
                mentions={showMentions}
              />
            )}
            <h2>ワークスペース</h2>
            <Link className="item" to={`/w/${current}/members`}>
              <Users aria-hidden className="icon" />
              メンバー
            </Link>
            {currentWorkspace.isOwner && (
              <button type="button" className="item" onClick={() => setStyling(true)}>
                <Palette aria-hidden className="icon" />
                アイコンを編集
              </button>
            )}
          </div>
        )}
        <h2>自分</h2>
        <Link className="item" to="/profile">
          <UserRound aria-hidden className="icon" />
          {me.displayName}
          {me.statusText && `・${me.statusText}`}
        </Link>
        <button type="button" className="item" onClick={onLogout}>
          <LogOut aria-hidden className="icon" />
          ログアウト
        </button>
      </aside>
      {menuOpen && (
        <button type="button" className="veil" aria-label="メニューを閉じる" onClick={() => setMenuAt(undefined)} />
      )}
      <div className="main">
        <ReadContext.Provider value={read}>
        <TypingContext.Provider value={tellTyping}>
        <Routes>
          <Route path="/profile" element={page('プロフィール', <Profile me={me} onChange={onChange} />)} />
          <Route
            path="/w/:wsId"
            element={
              <WorkspacePage workspaces={workspaces} render={page}>
                {(workspace) => {
                  if (!fresh) return <p>読み込み中…</p>
                  if (list[0]) {
                    return <Navigate to={`/w/${workspace.id}/c/${list[0].id}`} replace state={location.state as unknown} />
                  }
                  return (
                    <EmptyState
                      icon={MessagesSquare}
                      title="チャンネルはまだありません"
                      action={
                        workspace.isOwner ? (
                          <button type="button" className="btn" onClick={() => setAddingChannel(true)}>
                            チャンネルを追加
                          </button>
                        ) : (
                          <Link to={`/w/${workspace.id}/browse`}>公開チャンネルを探す</Link>
                        )
                      }
                    >
                      チャンネルは話題ごとの部屋です
                    </EmptyState>
                  )
                }}
              </WorkspacePage>
            }
          />
          <Route
            path="/w/:wsId/c/:channelId"
            element={
              <ChannelRoute
                workspaces={workspaces}
                channels={list}
                dms={loaded?.dms}
                fresh={fresh}
                render={page}
                loginId={me.loginId}
                listen={listen}
              />
            }
          />
          <Route
            path="/w/:wsId/search"
            element={
              <WorkspacePage workspaces={workspaces} render={page}>
                {(workspace) => <SearchPage key={workspace.id} workspaceId={workspace.id} />}
              </WorkspacePage>
            }
          />
          <Route
            path="/w/:wsId/browse"
            element={
              <WorkspacePage workspaces={workspaces} render={page}>
                {(workspace) => (
                  <Browse
                    key={workspace.id}
                    workspaceId={workspace.id}
                    onChanged={() => setChannelVersion((v) => v + 1)}
                    onLost={handleLost}
                  />
                )}
              </WorkspacePage>
            }
          />
          <Route
            path="/w/:wsId/members"
            element={
              <WorkspacePage workspaces={workspaces} render={page}>
                {(workspace) => (
                  <Members
                    key={workspace.id}
                    workspaceId={workspace.id}
                    isOwner={workspace.isOwner}
                    // 自分は今この画面を開いている
                    online={{ ...online, [me.loginId]: true }}
                    onLost={handleLost}
                  />
                )}
              </WorkspacePage>
            }
          />
          <Route
            path="/"
            element={
              first ? (
                <Navigate to={`/w/${first.id}`} replace state={notice ? { notice } : undefined} />
              ) : (
                page(
                  'RaiseChat',
                  <EmptyState
                    icon={LayoutGrid}
                    title="まだワークスペースがありません"
                    action={
                      <button type="button" className="btn" onClick={() => setCreating(true)}>
                        ワークスペースを作る
                      </button>
                    }
                  >
                    作るか、オーナーに招待してもらってください
                  </EmptyState>,
                )
              )
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </TypingContext.Provider>
        </ReadContext.Provider>
      </div>
      {addingChannel && currentWorkspace && (
        <CreateChannelDialog
          workspaceId={currentWorkspace.id}
          onCreated={(channel) => {
            setAddingChannel(false)
            setMenuAt(undefined)
            void navigate(`/w/${currentWorkspace.id}/c/${channel.id}`)
          }}
          onClose={() => setAddingChannel(false)}
        />
      )}
      {styling && currentWorkspace && (
        <StyleWorkspaceDialog
          key={currentWorkspace.id}
          workspace={currentWorkspace}
          onSaved={(saved) => {
            setWorkspaces((list) => list?.map((w) => (w.id === saved.id ? saved : w)))
            setStyling(false)
          }}
          onClose={() => setStyling(false)}
        />
      )}
      {creating && <CreateWorkspaceDialog onCreated={handleCreated} onClose={() => setCreating(false)} />}
    </div>
  )
}

type PageProps = {
  workspaces: Workspace[]
  render: (title: ReactNode, children: ReactNode) => ReactNode
  children: (workspace: Workspace) => ReactNode
}

/** 入っているワークスペースだけを出す。無い番号は、入れる最初の場所へ移す */
function WorkspacePage({ workspaces, render, children }: PageProps) {
  const { wsId } = useParams()
  const workspace = workspaces.find((w) => String(w.id) === wsId)
  if (!workspace) {
    const to = workspaces[0] ? `/w/${workspaces[0].id}` : '/'
    return <Navigate to={to} replace state={{ notice: LOST }} />
  }
  return render(workspace.name, children(workspace))
}

type ChannelRouteProps = {
  workspaces: Workspace[]
  channels?: Channel[]
  dms?: Dm[]
  fresh: boolean
  render: PageProps['render']
  loginId: string
  listen: Listen
}

/** 参加しているチャンネルだけを出す。一覧に無い番号は、入れる場所へ移す */
function ChannelRoute({ workspaces, channels, dms, fresh, render, loginId, listen }: ChannelRouteProps) {
  const { wsId, channelId } = useParams()
  const navigate = useNavigate()
  const workspace = workspaces.find((w) => String(w.id) === wsId)
  if (!workspace) return <Navigate to="/" replace state={{ notice: LOST }} />
  const channel = channels?.find((c) => String(c.id) === channelId)
  const dm = dms?.find((d) => String(d.channelId) === channelId)
  if (dm) {
    return render(
      <>
        DM: {dm.displayName} <small className="handle">@{dm.loginId}</small>
      </>,
      <div className="channel" key={dm.channelId}>
        {dm.left && (
          <p className="banner" role="status">
            相手はこのワークスペースを退出しました。過去のやりとりは読めますが、送れません
          </p>
        )}
        <Messages channelId={dm.channelId} loginId={loginId} listen={listen} readOnly={dm.left} />
      </div>,
    )
  }
  if (!channel) {
    if (fresh) return <Navigate to={`/w/${workspace.id}`} replace state={{ notice: LOST }} />
    return render(workspace.name, <p>読み込み中…</p>)
  }
  return render(
    <ChannelName channel={channel} />,
    <ChannelPage
      key={channel.id}
      workspaceId={workspace.id}
      isOwner={workspace.isOwner}
      channel={channel}
      loginId={loginId}
      listen={listen}
      onGone={() => void navigate(`/w/${workspace.id}`)}
    />,
  )
}

export default Frame
