import { useState, type FormEvent, type KeyboardEvent } from 'react'
import { postMessage, type Message } from './api.ts'

type Props = { channelId: number; parentId?: number; label: string; onSent: (message: Message) => void }

function Composer({ channelId, parentId, label, onSent }: Props) {
  const [body, setBody] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  async function send() {
    if (sending) return
    setSending(true)
    setError('')
    try {
      onSent(await postMessage(channelId, body, parentId))
      setBody('')
    } catch (e) {
      // 失敗したら入力した文は消さない
      setError(e instanceof Error ? e.message : String(e))
    }
    setSending(false)
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    void send()
  }

  // 日本語の変換を確定する Enter では送らない
  function handleKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    void send()
  }

  return (
    <form className="composer" onSubmit={handleSubmit}>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <textarea
        aria-label={label}
        placeholder={`${label}を書く（Enter で送信・Shift+Enter で改行）`}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        onKeyDown={handleKeyDown}
      />
      <button className="btn" disabled={sending}>
        送信
      </button>
    </form>
  )
}

export default Composer
