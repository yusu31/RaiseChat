import { useEffect, useState } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router'
import AuthForm from './AuthForm.tsx'
import Profile from './Profile.tsx'
import { fetchMe, logout, type Me } from './api.ts'

function App() {
  // undefined は「確かめている最中」、null は「ログインしていない」
  const [me, setMe] = useState<Me | null>()
  const [error, setError] = useState('')
  const location = useLocation()

  useEffect(() => {
    fetchMe().then(setMe, (e: Error) => setError(e.message))
  }, [])

  if (error) {
    return (
      <p className="error" role="alert">
        {error}
      </p>
    )
  }
  if (me === undefined) return <p>読み込み中…</p>

  // ログインした後は、開こうとしていた画面に戻す
  const from = (location.state as { from?: string } | null)?.from ?? '/'
  const guest = (mode: 'login' | 'register') =>
    me ? <Navigate to={from} replace /> : <AuthForm key={mode} mode={mode} onLogin={setMe} />

  async function handleLogout() {
    try {
      await logout()
      setMe(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <Routes>
      <Route path="/login" element={guest('login')} />
      <Route path="/register" element={guest('register')} />
      <Route
        path="/profile"
        element={
          me ? (
            <Profile me={me} onChange={setMe} />
          ) : (
            <Navigate to="/login" replace state={{ from: location.pathname }} />
          )
        }
      />
      <Route
        path="*"
        element={
          me ? (
            // S-03。ワークスペースを作る操作は F-04 の実装で足す
            <main className="empty">
              <h1>まだワークスペースがありません</h1>
              <p>{me.displayName} さんでログインしています</p>
              <p>
                <Link className="link" to="/profile">
                  プロフィールを編集
                </Link>
              </p>
              <button className="btn" onClick={() => void handleLogout()}>
                ログアウト
              </button>
            </main>
          ) : (
            <Navigate to="/login" replace state={{ from: location.pathname }} />
          )
        }
      />
    </Routes>
  )
}

export default App
