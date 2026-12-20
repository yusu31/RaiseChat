import { X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { listReplies, type Message } from './api.ts'
import Composer from './Composer.tsx'
import MessageItem from './MessageItem.tsx'
import { applyEvent, merge } from './messageList.ts'
import { useMarkRead } from './read.ts'
import type { Listen } from './Messages.tsx'

type Props = {
  parent: Message
  loginId: string
  listen: Listen
  readOnly: boolean
  onParentChanged: (message: Message) => void
  onParentRemoved: (id: number) => void
  onClose: () => void
}

/** S-05 スレッド（docs/screen-design.md）。親と返信（古い順）。返信の中には返信を作れない */
function Thread({ parent, loginId, listen, readOnly, onParentChanged, onParentRemoved, onClose }: Props) {
  const [replies, setReplies] = useState<Message[]>([])
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let stale = false
    listReplies(parent.id).then(
      (list) => {
        if (!stale) setReplies(list)
      },
      (e: Error) => {
        if (!stale) setError(e.message)
      },
    )
    return () => {
      stale = true
    }
  }, [parent.id, version])

  useEffect(
    () =>
      listen((event) => {
        if (event.type === 'CONNECTED') setVersion((v) => v + 1)
        else if (event.type === 'MEMBERSHIP_CHANGED') return
        else if (event.type === 'MESSAGE_CREATED') {
          if (event.message.parentId === parent.id) setReplies((list) => merge(list, [event.message]))
        } else setReplies((list) => applyEvent(list, event))
      }),
    [parent.id, listen],
  )

  // 返信のメンションは、スレッドを開くと読んだことになる
  useMarkRead(parent.channelId, replies.at(-1)?.id)

  const put = (message: Message) => setReplies((list) => merge(list, [message]))

  return (
    <section className="thread" aria-label="スレッド">
      <div className="thread-head">
        <h2>スレッド</h2>
        <button type="button" className="act" aria-label="閉じる" title="閉じる" onClick={onClose}>
          <X className="icon" aria-hidden />
        </button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="log">
        <ul className="rows">
          <MessageItem
            message={parent}
            loginId={loginId}
            readOnly={readOnly}
            onChanged={onParentChanged}
            onRemoved={onParentRemoved}
          />
          {replies.map((reply) => (
            <MessageItem
              key={reply.id}
              message={reply}
              loginId={loginId}
              readOnly={readOnly}
              onChanged={put}
              onRemoved={(id) => setReplies((list) => list.filter((m) => m.id !== id))}
            />
          ))}
        </ul>
      </div>
      {!readOnly && <Composer channelId={parent.channelId} parentId={parent.id} label="返信" onSent={put} />}
    </section>
  )
}

export default Thread
