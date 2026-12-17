import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { deleteMessage, editMessage, listMessages, postMessage, type Message } from './api.ts'
import Dialog from './Dialog.tsx'
import FormFoot from './FormFoot.tsx'
import type { RealtimeEvent } from './realtime.ts'
import { formatTime } from './time.ts'
import { useSubmit } from './useSubmit.ts'

export type Listen = (listener: (event: RealtimeEvent) => void) => () => void

const PAGE = 50

/** 同じ番号は置きかえて、番号の順（古い順）に並べる。送った答えと配信の両方が届いても 1 件になる */
function merge(list: Message[], incoming: Message[]) {
  const byId = new Map([...list, ...incoming].map((m) => [m.id, m]))
  return [...byId.values()].sort((a, b) => a.id - b.id)
}

type Props = { channelId: number; loginId: string; listen: Listen }

/** S-04 のメッセージの一覧と入力欄。本文は文字のまま出す（装飾は F-12） */
function Messages({ channelId, loginId, listen }: Props) {
  const [messages, setMessages] = useState<Message[]>()
  const [hasMore, setHasMore] = useState(false)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  const [removing, setRemoving] = useState<Message>()
  const end = useRef<HTMLDivElement>(null)
  const lastId = messages?.at(-1)?.id

  useEffect(() => {
    let stale = false
    listMessages(channelId).then(
      (page) => {
        if (stale) return
        setMessages(merge([], page))
        setHasMore(page.length === PAGE)
      },
      (e: Error) => {
        if (!stale) setError(e.message)
      },
    )
    return () => {
      stale = true
    }
  }, [channelId, version])

  useEffect(
    () =>
      listen((event) => {
        if (event.type === 'CONNECTED') setVersion((v) => v + 1)
        else if (event.type === 'MEMBERSHIP_CHANGED' || event.channelId !== channelId) return
        else if (event.type === 'MESSAGE_DELETED') {
          setMessages((list) => list?.filter((m) => m.id !== event.messageId))
        } else setMessages((list) => list && merge(list, [event.message]))
      }),
    [channelId, listen],
  )

  // 新しい投稿が増えたら下まで送る（前の分を読み込んだときは動かさない）
  useEffect(() => {
    end.current?.scrollIntoView?.({ block: 'end' })
  }, [lastId])

  async function loadOlder() {
    try {
      const page = await listMessages(channelId, messages?.[0]?.id)
      setMessages((list) => merge(list ?? [], page))
      setHasMore(page.length === PAGE)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  const remove = (id: number) => setMessages((list) => list?.filter((m) => m.id !== id))
  const put = (message: Message) => setMessages((list) => merge(list ?? [], [message]))

  return (
    <div className="chat">
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="log">
        {hasMore && (
          <button type="button" className="link" onClick={() => void loadOlder()}>
            前のメッセージを読み込む
          </button>
        )}
        {messages?.length === 0 && (
          <div className="empty">
            <p>まだメッセージがありません</p>
          </div>
        )}
        <ul className="rows">
          {messages?.map((message) => (
            <MessageItem
              key={message.id}
              message={message}
              mine={message.author.loginId === loginId}
              onEdited={put}
              onRemove={() => setRemoving(message)}
            />
          ))}
        </ul>
        <div ref={end} />
      </div>
      <Composer channelId={channelId} onSent={put} />
      {removing && (
        <RemoveDialog
          message={removing}
          onDone={() => {
            remove(removing.id)
            setRemoving(undefined)
          }}
          onClose={() => setRemoving(undefined)}
        />
      )}
    </div>
  )
}

type ItemProps = { message: Message; mine: boolean; onEdited: (message: Message) => void; onRemove: () => void }

function MessageItem({ message, mine, onEdited, onRemove }: ItemProps) {
  const [draft, setDraft] = useState<string>()
  const { error, sending, submit } = useSubmit(
    () => editMessage(message.id, draft ?? ''),
    (edited) => {
      onEdited(edited)
      setDraft(undefined)
    },
  )

  return (
    <li className="row">
      <div className="who">
        <b>{message.author.displayName}</b> <span>{formatTime(message.createdAt)}</span>
        {message.editedAt && <small>（編集済み）</small>}
        {draft === undefined ? (
          <div className="body">{message.body}</div>
        ) : (
          <form onSubmit={submit}>
            <textarea aria-label="本文を編集" value={draft} onChange={(e) => setDraft(e.target.value)} />
            <FormFoot error={error} sending={sending} label="保存" onClose={() => setDraft(undefined)} />
          </form>
        )}
      </div>
      {mine && draft === undefined && (
        <div>
          <button type="button" className="link" onClick={() => setDraft(message.body)}>
            編集
          </button>
          <button type="button" className="link" onClick={onRemove}>
            削除
          </button>
        </div>
      )}
    </li>
  )
}

function Composer({ channelId, onSent }: { channelId: number; onSent: (message: Message) => void }) {
  const [body, setBody] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  async function send() {
    if (sending) return
    setSending(true)
    setError('')
    try {
      onSent(await postMessage(channelId, body))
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
        aria-label="メッセージ"
        placeholder="メッセージを書く（Enter で送信・Shift+Enter で改行）"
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

function RemoveDialog({ message, onDone, onClose }: { message: Message; onDone: () => void; onClose: () => void }) {
  const { error, sending, submit } = useSubmit(() => deleteMessage(message.id), onDone)

  return (
    <Dialog title="メッセージを削除しますか" onClose={onClose}>
      <form onSubmit={submit}>
        <p>全員の画面から消えます。</p>
        <FormFoot error={error} sending={sending} label="削除する" danger onClose={onClose} />
      </form>
    </Dialog>
  )
}

export default Messages
