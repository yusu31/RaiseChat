import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { login, register, type Me } from './api.ts'
import PasswordField from './PasswordField.tsx'

type Props = { mode: 'login' | 'register'; expired?: boolean; onLogin: (me: Me) => void }

/** S-01 ログインと S-02 新規登録（docs/screen-design.md） */
function AuthForm({ mode, expired = false, onLogin }: Props) {
  const isRegister = mode === 'register'
  const [loginId, setLoginId] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setSending(true)
    setError('')
    try {
      if (isRegister) await register(loginId, password)
      onLogin(await login(loginId, password))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      setSending(false)
    }
  }

  return (
    <main className="auth">
      <form className="card" onSubmit={(e) => void handleSubmit(e)}>
        <h1>RaiseChat</h1>
        <p className="lead">{isRegister ? '新規登録' : 'ログイン'}</p>
        {expired && <p role="status">ログインが切れました。もう一度ログインしてください</p>}
        <label className="field">
          ユーザーID {isRegister && <small>半角英数字と _ の 3〜20 文字</small>}
          <input
            autoComplete="username"
            required
            value={loginId}
            onChange={(e) => setLoginId(e.target.value)}
          />
        </label>
        <PasswordField
          label={<>パスワード {isRegister && <small>15〜64 文字</small>}</>}
          autoComplete={isRegister ? 'new-password' : 'current-password'}
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="btn" disabled={sending}>
          {isRegister ? '登録する' : 'ログイン'}
        </button>
        <Link className="link" to={isRegister ? '/login' : '/register'}>
          {isRegister ? 'ログインへ戻る' : 'はじめての方は新規登録'}
        </Link>
      </form>
    </main>
  )
}

export default AuthForm
