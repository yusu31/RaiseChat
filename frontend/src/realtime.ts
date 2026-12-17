import { Client, type IMessage, type StompSubscription } from '@stomp/stompjs'
import type { Message, Reaction } from './api.ts'

export type RealtimeEvent =
  | { type: 'MESSAGE_CREATED' | 'MESSAGE_UPDATED'; message: Message; channelId: number; messageId: number }
  | { type: 'MESSAGE_DELETED'; channelId: number; messageId: number }
  | { type: 'REPLY_COUNT_CHANGED'; channelId: number; messageId: number; replyCount: number }
  | { type: 'REACTIONS_CHANGED'; channelId: number; messageId: number; reactions: Reaction[] }
  | { type: 'MEMBERSHIP_CHANGED' }
  | {
      type: 'MENTIONED'
      channelId: number
      messageId: number
      parentId: number | null
      from: string
      channelKind: 'PUBLIC' | 'PRIVATE' | 'DM'
      channelName: string | null
    }
  /** つながった（つなぎ直しを含む）。届かなかった分は一覧を取り直して埋める */
  | { type: 'CONNECTED' }

export type Realtime = { setChannels: (ids: number[]) => void; close: () => void }

const csrfToken = () => decodeURIComponent(/(?:^|; )XSRF-TOKEN=([^;]*)/.exec(document.cookie)?.[1] ?? '')

/** design.md §4.2 の接続。画面からは送らず、受け取るだけ */
export function connectRealtime(onEvent: (event: RealtimeEvent) => void): Realtime {
  let wanted: number[] = []
  const subscriptions = new Map<number, StompSubscription>()
  const receive = (frame: IMessage) => onEvent(JSON.parse(frame.body) as RealtimeEvent)

  const client = new Client({
    brokerURL: `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`,
    reconnectDelay: 2000,
    heartbeatIncoming: 10000,
    heartbeatOutgoing: 10000,
    // ログインで CSRF トークンが変わるので、つなぐたびに読み直す
    beforeConnect: () => {
      client.connectHeaders = { 'X-XSRF-TOKEN': csrfToken() }
    },
    onConnect: () => {
      subscriptions.clear()
      client.subscribe('/user/queue/notifications', receive)
      client.subscribe('/user/queue/dm', receive)
      // 切られた直後は一覧が古いことがあるので、購読の前に取り直してもらう
      onEvent({ type: 'CONNECTED' })
    },
  })

  function sync() {
    if (!client.connected) return
    for (const [id, subscription] of subscriptions) {
      if (!wanted.includes(id)) {
        subscription.unsubscribe()
        subscriptions.delete(id)
      }
    }
    for (const id of wanted) {
      if (!subscriptions.has(id)) subscriptions.set(id, client.subscribe(`/topic/channels/${id}`, receive))
    }
  }

  client.activate()
  return {
    setChannels: (ids) => {
      wanted = ids
      sync()
    },
    close: () => void client.deactivate(),
  }
}
