import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Link } from 'react-router'
import { updateProfile, uploadAvatar, type Me } from './api.ts'

const MAX_AVATAR_BYTES = 10 * 1024 * 1024

type Props = { me: Me; onChange: (me: Me) => void }

/** S-09 プロフィール（docs/screen-design.md） */
function Profile({ me, onChange }: Props) {
  const [displayName, setDisplayName] = useState(me.displayName)
  const [statusText, setStatusText] = useState(me.statusText ?? '')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [sending, setSending] = useState(false)
  // 画像の URL は変わらないので、差し替えたら番号を変えて読み直させる
  const [version, setVersion] = useState(0)

  async function send(action: () => Promise<Me>) {
    setSending(true)
    setError('')
    setSaved(false)
    try {
      onChange(await action())
      setSaved(true)
      return true
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      return false
    } finally {
      setSending(false)
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    void send(() => updateProfile(displayName, statusText))
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const file = input.files?.[0]
    if (!file) return
    if (file.size > MAX_AVATAR_BYTES) {
      setSaved(false)
      setError('ファイルは 10MB までです')
    } else if (await send(() => uploadAvatar(file))) {
      setVersion((v) => v + 1)
    }
    // 同じファイルをもう一度選べるようにする
    input.value = ''
  }

  return (
    <main className="auth">
      <form className="card" onSubmit={handleSubmit}>
        <h1>プロフィール</h1>
        <p>@{me.loginId}</p>
        {me.hasAvatar ? (
          <img
            className="avatar"
            alt="自分のアバター"
            src={`/api/users/${me.loginId}/avatar?v=${version}`}
          />
        ) : (
          <span className="avatar" role="img" aria-label="既定のアバター">
            {Array.from(me.displayName)[0]}
          </span>
        )}
        <label className="field">
          画像を選ぶ <small>JPEG・PNG・WebP・GIF、10MB まで</small>
          <input
            type="file"
            accept=".jpg,.jpeg,.png,.webp,.gif"
            disabled={sending}
            onChange={(e) => void handleFile(e)}
          />
        </label>
        <label className="field">
          表示名 <small>1〜30 文字</small>
          <input required value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
        </label>
        <label className="field">
          ステータス <small>100 文字まで。空にすると消えます</small>
          <input value={statusText} onChange={(e) => setStatusText(e.target.value)} />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {saved && <p role="status">保存しました</p>}
        <button className="btn" disabled={sending}>
          保存する
        </button>
        <Link className="link" to="/">
          戻る
        </Link>
      </form>
    </main>
  )
}

export default Profile
