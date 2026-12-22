import { MessageSquare, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import AttachmentList from './AttachmentList.tsx'
import { deleteMessage, editMessage, setReaction, type Message } from './api.ts'
import Avatar from './Avatar.tsx'
import Dialog from './Dialog.tsx'
import FormFoot from './FormFoot.tsx'
import MessageBody from './MessageBody.tsx'
import { formatTime } from './time.ts'
import { useSubmit } from './useSubmit.ts'

// サーバーが受け付ける絵文字と同じ（MessageController.EMOJIS）
const EMOJIS = ['👍', '🎉', '👀']

type Props = {
  message: Message
  loginId: string
  /** 相手が退出した DM。反応も編集も出さない（AC-55） */
  readOnly?: boolean
  /** 検索の結果から移ってきた投稿 */
  hit?: boolean
  /** 開いた後に届いた投稿（下から入る） */
  fresh?: boolean
  onChanged: (message: Message) => void
  onRemoved: (id: number) => void
  /** スレッドの中では渡さない（返信への返信は作れない） */
  onReply?: () => void
}

function MessageItem({ message, loginId, readOnly = false, hit = false, fresh = false, onChanged, onRemoved, onReply }: Props) {
  const [draft, setDraft] = useState<string>()
  const [removing, setRemoving] = useState(false)
  const [failed, setFailed] = useState('')
  // 自分で付けた絵文字。数が届いて出た時に 1 回だけ弾ませる
  const [popped, setPopped] = useState('')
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
    setPopped(on ? emoji : '')
    try {
      await setReaction(message.id, emoji, on)
    } catch (e) {
      setFailed(e instanceof Error ? e.message : String(e))
    }
  }

  const reaction = (emoji: string) => {
    const users = message.reactions.find((r) => r.emoji === emoji)?.users ?? []
    const pressed = users.includes(loginId)
    return (
      <button
        key={emoji}
        type="button"
        className={popped === emoji && pressed ? 'chip pop' : 'chip'}
        onAnimationEnd={() => setPopped('')}
        aria-pressed={pressed}
        disabled={readOnly}
        onClick={() => void toggle(emoji, !pressed)}
      >
        {users.length ? `${emoji} ${users.length}` : emoji}
      </button>
    )
  }
  const counted = EMOJIS.filter((emoji) => message.reactions.some((r) => r.emoji === emoji && r.users.length))
  const editing = draft !== undefined

  // 12h の形: 枠の無い行。付いたリアクションと返信の数は本文の下、まだ付いていない絵文字と操作は行の右上（hover・focus で出る）
  return (
    <li className={['msg', hit && 'hit', fresh && 'fresh'].filter(Boolean).join(' ')}>
      <Avatar
        loginId={message.author.loginId}
        displayName={message.author.displayName}
        hasAvatar={message.author.hasAvatar}
        alt=""
        decorative
      />
      <div className="who">
        <p className="meta">
          <b>{message.author.displayName}</b> <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
          {message.editedAt && <small>（編集済み）</small>}
        </p>
        {editing ? (
          <form onSubmit={submit}>
            <textarea aria-label="本文を編集" value={draft} onChange={(e) => setDraft(e.target.value)} />
            <FormFoot error={error} sending={sending} label="保存" onClose={() => setDraft(undefined)} />
          </form>
        ) : (
          <MessageBody body={message.body} mentions={message.mentions} />
        )}
        {message.attachments.length > 0 && <AttachmentList attachments={message.attachments} />}
        {(counted.length > 0 || (onReply && message.replyCount > 0)) && (
          <div className="tools">
            {counted.map(reaction)}
            {onReply && message.replyCount > 0 && (
              <button type="button" className="replies" onClick={onReply}>
                <MessageSquare className="icon" aria-hidden />
                返信 {message.replyCount} 件
              </button>
            )}
          </div>
        )}
        {failed && (
          <p className="error" role="alert">
            {failed}
          </p>
        )}
      </div>
      {!editing && (
        <div className="acts">
          {!readOnly && EMOJIS.filter((emoji) => !counted.includes(emoji)).map(reaction)}
          {onReply && !message.replyCount && <IconButton label="返信" icon={MessageSquare} onClick={onReply} />}
          {mine && !readOnly && (
            <>
              <IconButton label="編集" icon={Pencil} onClick={() => setDraft(message.body)} />
              <IconButton label="削除" icon={Trash2} onClick={() => setRemoving(true)} />
            </>
          )}
        </div>
      )}
      {removing && (
        <RemoveDialog message={message} onDone={() => onRemoved(message.id)} onClose={() => setRemoving(false)} />
      )}
    </li>
  )
}

/** 名前（読み上げ・ツールチップ）つきのアイコンだけのボタン */
function IconButton({ label, icon: Icon, onClick }: { label: string; icon: typeof Pencil; onClick: () => void }) {
  return (
    <button type="button" className="act" aria-label={label} title={label} onClick={onClick}>
      <Icon className="icon" aria-hidden />
    </button>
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
