import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useMatch, useNavigate, useParams } from 'react-router'
import { listWorkspaces, type Me, type Workspace } from './api.ts'
import CreateWorkspaceDialog from './CreateWorkspaceDialog.tsx'
import Members from './Members.tsx'
import Profile from './Profile.tsx'

type Props = { me: Me; onChange: (me: Me) => void; onLogout: () => void }

const LOST = 'この場所は見られなくなりました'

/** 共通の枠（左の一覧＋上の帯）。S-03 以降の画面はこの中に出す（docs/screen-design.md） */
function Frame({ me, onChange, onLogout }: Props) {
  const [workspaces, setWorkspaces] = useState<Workspace[]>()
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)
  // 開いた画面を覚えておき、移ったら左の一覧（狭い幅）を閉じる
  const [menuAt, setMenuAt] = useState<string>()
  const location = useLocation()
  const navigate = useNavigate()
  const current = useMatch('/w/:wsId/*')?.params.wsId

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

  function handleSwitch(value: string) {
    if (value === 'new') setCreating(true)
    else void navigate(`/w/${value}`)
  }

  function handleCreated(workspace: Workspace) {
    setWorkspaces((list) => [...(list ?? []), workspace])
    setCreating(false)
    void navigate(`/w/${workspace.id}`)
  }

  const page = (title: string, children: ReactNode) => (
    <>
      <header>
        <button
          type="button"
          className="menu"
          aria-label="メニュー"
          onClick={() => setMenuAt(menuAt === location.key ? undefined : location.key)}
        >
          ☰
        </button>
        <h1>{title}</h1>
      </header>
      {notice && (
        <p className="banner" role="status">
          {notice}
        </p>
      )}
      {children}
    </>
  )

  return (
    <div className={menuAt === location.key ? 'app nav' : 'app'}>
      <aside className="side">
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
        {workspaces.some((w) => String(w.id) === current) && (
          <>
            <h2>ワークスペース</h2>
            <Link className="item" to={`/w/${current}/members`}>
              メンバー一覧
            </Link>
          </>
        )}
        <h2>自分</h2>
        <Link className="item" to="/profile">
          {me.displayName}
          {me.statusText && `・${me.statusText}`}
        </Link>
        <button type="button" className="item" onClick={onLogout}>
          ログアウト
        </button>
      </aside>
      {menuAt === location.key && (
        <button type="button" className="veil" aria-label="メニューを閉じる" onClick={() => setMenuAt(undefined)} />
      )}
      <div className="main">
        <Routes>
          <Route path="/profile" element={page('プロフィール', <Profile me={me} onChange={onChange} />)} />
          <Route
            path="/w/:wsId"
            element={<WorkspacePage workspaces={workspaces} render={page} />}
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
                  <div className="empty">
                    <h2>まだワークスペースがありません</h2>
                    <p>作るか、オーナーに招待してもらってください</p>
                    <button type="button" className="btn" onClick={() => setCreating(true)}>
                      ワークスペースを作る
                    </button>
                  </div>,
                )
              )
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
      {creating && <CreateWorkspaceDialog onCreated={handleCreated} onClose={() => setCreating(false)} />}
    </div>
  )
}

type PageProps = {
  workspaces: Workspace[]
  render: (title: string, children: ReactNode) => ReactNode
  children?: (workspace: Workspace) => ReactNode
}

/** 入っているワークスペースだけを出す。無い番号は、入れる最初の場所へ移す */
function WorkspacePage({ workspaces, render, children }: PageProps) {
  const { wsId } = useParams()
  const workspace = workspaces.find((w) => String(w.id) === wsId)
  if (!workspace) {
    const to = workspaces[0] ? `/w/${workspaces[0].id}` : '/'
    return <Navigate to={to} replace state={{ notice: LOST }} />
  }
  return render(
    workspace.name,
    children ? (
      children(workspace)
    ) : (
      <div className="empty">
        <p>チャンネルはまだありません</p>
      </div>
    ),
  )
}

export default Frame
