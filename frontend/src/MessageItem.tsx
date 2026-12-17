import { useState } from 'react'
import { deleteMessage, editMessage, setReaction, type Message } from './api.ts'
import Dialog from './Dialog.tsx'
import FormFoot from './FormFoot.tsx'
import { formatTime } from './time.ts'
import { useSubmit } from './useSubmit.ts'

// サーバーが受け付ける絵文字と同じ（MessageController.EMOJIS）
const EMOJIS = ['👍', '🎉', '👀']

/** メンションになった @ID だけを囲む。ほかは文字のまま（HTML は解釈しない） */
function highlight(body: string, mentions: string[]) {
  const mentioned = new Set(mentions.map((id) => id.toLowerCase()))
  return body.split(/((?<![A-Za-z0-9_])@[A-Za-z0-9_]{3,20}(?![A-Za-z0-9_]))/).map((part, index) =>
    index % 2 === 1 && mentioned.has(part.slice(1).toLowerCase()) ? (
      <span key={index} className="at">
        {part}
      </span>
    ) : (
      part
    ),
  )
}

type Props = {
  message: Message
  loginId: string
  /** 相手が退出した DM。反応も編集も出さない（AC-55） */
  readOnly?: boolean
  onChanged: (message: Message) => void
  onRemoved: (id: number) => void
  /** スレッドの中では渡さない（返信への返信は作れない） */
  onReply?: () => void
}

function MessageItem({ message, loginId, readOnly = false, onChanged, onRemoved, onReply }: Props) {
  const [draft, setDraft] = useState<string>()
  const [removing, setRemoving] = useState(false)
  const [failed, setFailed] = useState('')
  const mine = message.author.loginId === loginId
  const { error, sending, submit } = useSubmit(
    () => editMessage(message.id, draft ?? ''),
    (edited) => {
      onChanged(edited)
      setDraft(undefined)
    },
  )

  // 数は配信で届く。失敗したときだけ理由を出す
  async function toggle(emoji: string, on: boolean) {
    setFailed('')
    try {
      await setReaction(message.id, emoji, on)
    } catch (e) {
      setFailed(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <li className="row">
      <div className="who">
        <b>{message.author.displayName}</b> <span>{formatTime(message.createdAt)}</span>
        {message.editedAt && <small>（編集済み）</small>}
        {draft === undefined ? (
          <div className="body">{highlight(message.body, message.mentions)}</div>
        ) : (
          <form onSubmit={submit}>
            <textarea aria-label="本文を編集" value={draft} onChange={(e) => setDraft(e.target.value)} />
            <FormFoot error={error} sending={sending} label="保存" onClose={() => setDraft(undefined)} />
          </form>
        )}
        <div className="tools">
          {EMOJIS.map((emoji) => {
            const users = message.reactions.find((r) => r.emoji === emoji)?.users ?? []
            const pressed = users.includes(loginId)
            if (readOnly && !users.length) return null
            return (
              <button
                key={emoji}
                type="button"
                className="chip"
                aria-pressed={pressed}
                disabled={readOnly}
                onClick={() => void toggle(emoji, !pressed)}
              >
                {users.length ? `${emoji} ${users.length}` : emoji}
              </button>
            )
          })}
          {onReply && (
            <button type="button" className="link" onClick={onReply}>
              {message.replyCount ? `返信 ${message.replyCount} 件` : '返信'}
            </button>
          )}
          {mine && !readOnly && draft === undefined && (
            <>
              <button type="button" className="link" onClick={() => setDraft(message.body)}>
                編集
              </button>
              <button type="button" className="link" onClick={() => setRemoving(true)}>
                削除
              </button>
            </>
          )}
        </div>
        {failed && (
          <p className="error" role="alert">
            {failed}
          </p>
        )}
      </div>
      {removing && (
        <RemoveDialog message={message} onDone={() => onRemoved(message.id)} onClose={() => setRemoving(false)} />
      )}
    </li>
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

export default MessageItem
