import { useState, type ChangeEvent, type FormEvent } from 'react'
import { updateProfile, uploadAvatar, type Me } from './api.ts'
import Avatar from './Avatar.tsx'
import { stripMetadata } from './stripMetadata.ts'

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
    const checkSize = (target: File) => {
      if (target.size > MAX_AVATAR_BYTES) throw new Error('ファイルは 10MB までです')
    }
    const upload = async () => {
      checkSize(file)
      const clean = await stripMetadata(file)
      // 描き直すと大きくなることがある
      checkSize(clean)
      return uploadAvatar(clean)
    }
    if (await send(upload)) setVersion((v) => v + 1)
    // 同じファイルをもう一度選べるようにする
    input.value = ''
  }

  return (
    <main className="page">
      <form className="card" onSubmit={handleSubmit}>
        <div className="profile-head">
          <Avatar {...me} alt="自分のアバター" version={version} />
          <div>
            <b>{me.displayName}</b>
            <p className="sub mono">@{me.loginId}</p>
          </div>
        </div>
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
        <button className="btn" disabled={sending}>
          保存する
        </button>
        {/* 結果はボタンの下に場所を取っておく。上に出すと、押した瞬間にボタンが動く */}
        <div className="form-result">
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          {saved && <p role="status">保存しました</p>}
        </div>
      </form>
    </main>
  )
}

export default Profile
