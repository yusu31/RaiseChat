import { Paperclip, SendHorizontal, X } from 'lucide-react'
import { useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from 'react'
import { postFiles, postMessage, type Message } from './api.ts'
import { stripMetadata } from './stripMetadata.ts'

const MAX_FILES = 5
const MAX_BYTES = 10 * 1024 * 1024

type Props = {
  channelId: number
  parentId?: number
  label: string
  /** 添付は親のメッセージにだけ付く（design.md §4.1） */
  attachable?: boolean
  /** 空でない文を打つたびに呼ぶ */
  onTyped?: () => void
  /** 送信ボタンの左に出す文（入力中の人） */
  note?: string
  onSent: (message: Message) => void
}

function Composer({ channelId, parentId, label, attachable = false, onTyped, note, onSent }: Props) {
  const [body, setBody] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  // 送れた回数。紙飛行機を作り直して、毎回はじめから飛ばす
  const [flights, setFlights] = useState(0)

  // サーバーも確かめる。ここでは送る前に理由を出す
  function choose(event: ChangeEvent<HTMLInputElement>) {
    const added = [...(event.target.files ?? [])]
    // 同じファイルをもう一度選べるようにする
    event.target.value = ''
    if (files.length + added.length > MAX_FILES) return setError(`添付は ${MAX_FILES} つまでです`)
    if (added.some((f) => f.size > MAX_BYTES)) return setError('ファイルは 10MB までです')
    setError('')
    setFiles([...files, ...added])
  }

  async function post() {
    if (!files.length) return postMessage(channelId, body, parentId)
    // 写真の撮影場所などの情報を落としてから送る
    const clean = await Promise.all(files.map(async (f) => (f.type.startsWith('image/') ? await stripMetadata(f) : f)))
    return postFiles(channelId, body, clean)
  }

  async function send() {
    if (sending) return
    setSending(true)
    setError('')
    try {
      onSent(await post())
      setBody('')
      setFiles([])
      setFlights((n) => n + 1)
    } catch (e) {
      // 失敗したら入力した文と選んだファイルは消さない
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

  // 12h の形: 入力欄・選んだファイル・添付・送信を 1 枚のカードにまとめる
  return (
    <form className="composer" onSubmit={handleSubmit}>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {files.length > 0 && (
        <ul className="chosen">
          {files.map((file, index) => (
            <li key={index}>
              <span>{file.name}</span>
              <button
                type="button"
                className="act"
                aria-label={`${file.name} を外す`}
                title="外す"
                onClick={() => setFiles(files.filter((_, i) => i !== index))}
              >
                <X className="icon" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <textarea
        aria-label={label}
        placeholder={`${label}を書く（Enter で送信・Shift+Enter で改行）`}
        value={body}
        onChange={(e) => {
          setBody(e.target.value)
          if (e.target.value.trim()) onTyped?.()
        }}
        onKeyDown={handleKeyDown}
      />
      <div className="composer-foot">
        {attachable && (
          <label className="attach act" title="ファイルを添付">
            <Paperclip className="icon" aria-hidden />
            <input type="file" multiple aria-label="ファイルを添付" onChange={choose} />
          </label>
        )}
        <span className="typing" aria-live="polite">
          {note}
        </span>
        <button className="btn" disabled={sending}>
          <SendHorizontal key={flights} className={flights ? 'icon fly' : 'icon'} aria-hidden />
          送信
        </button>
      </div>
    </form>
  )
}

export default Composer
