import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { listMessages, type Message } from './api.ts'
import Composer from './Composer.tsx'
import MessageItem from './MessageItem.tsx'
import { applyEvent, merge } from './messageList.ts'
import type { RealtimeEvent } from './realtime.ts'
import Thread from './Thread.tsx'

export type Listen = (listener: (event: RealtimeEvent) => void) => () => void

const PAGE = 50

type Props = { channelId: number; loginId: string; listen: Listen; readOnly?: boolean }

/** S-04 のメッセージの一覧と入力欄。開いているスレッドは URL の ?thread= で持つ。装飾は F-12 */
function Messages({ channelId, loginId, listen, readOnly = false }: Props) {
  const [messages, setMessages] = useState<Message[]>()
  const [hasMore, setHasMore] = useState(false)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  const [params, setParams] = useSearchParams()
  const end = useRef<HTMLDivElement>(null)
  const lastId = messages?.at(-1)?.id
  const parent = messages?.find((m) => String(m.id) === params.get('thread'))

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
        else if (event.type === 'MESSAGE_CREATED') {
          // 返信はスレッドの中に出す
          if (event.message.parentId === null) setMessages((list) => list && merge(list, [event.message]))
        } else setMessages((list) => list && applyEvent(list, event))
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
    <div className={parent ? 'panes open' : 'panes'}>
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
                loginId={loginId}
                onChanged={put}
                onRemoved={remove}
                readOnly={readOnly}
                onReply={
                  readOnly && !message.replyCount ? undefined : () => setParams({ thread: String(message.id) })
                }
              />
            ))}
          </ul>
          <div ref={end} />
        </div>
        {!readOnly && <Composer channelId={channelId} label="メッセージ" attachable onSent={put} />}
      </div>
      {parent && (
        <Thread
          key={parent.id}
          parent={parent}
          loginId={loginId}
          listen={listen}
          readOnly={readOnly}
          onParentChanged={put}
          onParentRemoved={remove}
          onClose={() => setParams({})}
        />
      )}
    </div>
  )
}

export default Messages
