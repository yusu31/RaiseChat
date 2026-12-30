import { MessageSquare } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { listAround, listMessages, type Message } from './api.ts'
import Composer from './Composer.tsx'
import EmptyState from './EmptyState.tsx'
import MessageItem from './MessageItem.tsx'
import { applyEvent, merge, replay } from './messageList.ts'
import { useMarkRead } from './read.ts'
import type { RealtimeEvent } from './realtime.ts'
import Thread from './Thread.tsx'
import { typingText, useTellTyping, useTypingNames } from './typing.ts'

export type Listen = (listener: (event: RealtimeEvent) => void) => () => void

const PAGE = 50
// ?around= は、その投稿までをこの数、後ろを 1 件多く返す（多い 1 件は、さらに後ろがあるかの目印）
const HALF = PAGE / 2

type Props = { channelId: number; loginId: string; listen: Listen; readOnly?: boolean }

/** S-04 のメッセージの一覧と入力欄。開いているスレッドは URL の ?thread= で持つ。装飾は F-12 */
function Messages({ channelId, loginId, listen, readOnly = false }: Props) {
  const [messages, setMessages] = useState<Message[]>()
  const [hasMore, setHasMore] = useState(false)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  const [params, setParams] = useSearchParams()
  const typing = useTellTyping(channelId)
  const typingNames = useTypingNames(channelId, loginId, listen)
  // 検索の結果から来たときは、その投稿の前後を出す
  const around = Number(params.get('around')) || undefined
  // 後ろにまだ読んでいない投稿があるか
  const [gap, setGap] = useState(false)
  // 新着を受け取る側は state ではなくこちらを見る。state は描き直して effect を付け直すまで古い値のままで、
  // その間に届いた新着を、読み切っていない一覧に混ぜてしまうため（#112）
  // 読み込みの途中は前の値のまま。途中で捨てた新着も、取り直した一覧に入っているので漏れない
  const gapNow = useRef(false)
  // 読み込みの途中に届いたこのチャンネルの知らせ。読み込んでいないときは null
  const arrived = useRef<RealtimeEvent[] | null>(null)
  const end = useRef<HTMLDivElement>(null)
  // 開いた時にあった投稿の最後の番号。これより後の投稿だけを、下から入る動きにする（前を読み込んだ分は番号が小さい）
  const opened = `${channelId}:${around ?? ''}`
  const [baseline, setBaseline] = useState<{ key: string; max: number }>()
  const lastId = messages?.at(-1)?.id
  const parent = messages?.find((m) => String(m.id) === params.get('thread'))

  useEffect(() => {
    let stale = false
    // 読み込みの途中に届いた知らせは、答えが来たら上に重ねる。答えは途中の時点の中身なので、置きかえると消える（#112）
    arrived.current = []
    const load = around ? listAround(channelId, around) : listMessages(channelId)
    load.then(
      (page) => {
        if (stale) return
        gapNow.current = around !== undefined && page.filter((m) => m.id > around).length > HALF
        // 後ろを読み切っていないときは新着を足さない（間が抜けるため）
        setMessages(replay(merge([], page), arrived.current, (m) => m.parentId === null && !gapNow.current))
        const key = `${channelId}:${around ?? ''}`
        // 取り直し（つなぎ直し）では変えない。切れていた間に届いた分も新着
        setBaseline((b) => (b?.key === key ? b : { key, max: Math.max(0, ...page.map((m) => m.id)) }))
        arrived.current = null
        setHasMore(around ? page.filter((m) => m.id <= around).length === HALF : page.length === PAGE)
        setGap(gapNow.current)
      },
      (e: Error) => {
        if (stale) return
        arrived.current = null
        setError(e.message)
      },
    )
    return () => {
      stale = true
    }
  }, [channelId, version, around])

  useEffect(
    () =>
      listen((event) => {
        if (event.type === 'CONNECTED') setVersion((v) => v + 1)
        else if (event.type === 'SUBSCRIBED') {
          if (event.channelIds.includes(channelId)) setVersion((v) => v + 1)
        } else if (!('channelId' in event) || event.channelId !== channelId) return
        else if (arrived.current) arrived.current.push(event)
        else if (event.type === 'MESSAGE_CREATED') {
          // 返信はスレッドの中に出す
          // 間が抜けるので、後ろを読み切っていないときは足さない
          if (event.message.parentId === null && !gapNow.current) setMessages((list) => list && merge(list, [event.message]))
        } else setMessages((list) => list && applyEvent(list, event))
      }),
    [channelId, listen],
  )

  // 後ろを読み切っていないときは、表示していない投稿を既読にしない
  useMarkRead(channelId, gap ? undefined : lastId)

  // 新しい投稿が増えたら下まで送る（前の分を読み込んだときは動かさない）
  useEffect(() => {
    if (!around) end.current?.scrollIntoView?.({ block: 'end' })
  }, [lastId, around])

  const found = messages?.some((m) => m.id === around)
  useEffect(() => {
    if (found) document.querySelector('.chat .hit')?.scrollIntoView?.({ block: 'center' })
  }, [found, around])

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

  // スレッドの開け閉めでは、開いている場所（around）を変えない
  function setThread(id?: number) {
    const next = new URLSearchParams(params)
    if (id) next.set('thread', String(id))
    else next.delete('thread')
    setParams(next)
  }

  const toLatest = () => setParams({})
  // 後ろを読み切っていないときに送ったら、最新へ移る
  const sent = (message: Message) => {
    typing.reset()
    if (gap) toLatest()
    else put(message)
  }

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
            <EmptyState icon={MessageSquare} title="まだメッセージがありません">
              {!readOnly && '下の入力欄から、最初のひとことを送れます'}
            </EmptyState>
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
                hit={message.id === around}
                fresh={baseline?.key === opened && message.id > baseline.max}
                onReply={readOnly && !message.replyCount ? undefined : () => setThread(message.id)}
              />
            ))}
          </ul>
          {gap && (
            <button type="button" className="link" onClick={toLatest}>
              最新のメッセージへ
            </button>
          )}
          <div ref={end} />
        </div>
        {!readOnly && (
          <Composer
            channelId={channelId}
            label="メッセージ"
            attachable
            onTyped={typing.typed}
            note={typingText(typingNames)}
            onSent={sent}
          />
        )}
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
          onClose={() => setThread()}
        />
      )}
    </div>
  )
}

export default Messages
