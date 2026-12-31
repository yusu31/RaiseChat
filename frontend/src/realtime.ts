import { Client, ReconnectionTimeMode, type IMessage, type StompSubscription } from '@stomp/stompjs'
import type { Message, Reaction } from './api.ts'

export type RealtimeEvent =
  | { type: 'MESSAGE_CREATED' | 'MESSAGE_UPDATED'; message: Message; channelId: number; messageId: number }
  | { type: 'MESSAGE_DELETED'; channelId: number; messageId: number }
  | { type: 'REPLY_COUNT_CHANGED'; channelId: number; messageId: number; replyCount: number }
  | { type: 'REACTIONS_CHANGED'; channelId: number; messageId: number; reactions: Reaction[] }
  | { type: 'MEMBERSHIP_CHANGED' }
  | { type: 'TYPING'; channelId: number; loginId: string; displayName: string }
  | { type: 'PRESENCE_CHANGED'; loginId: string; online: boolean }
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
  /** 切れた。つなぎ直しに失敗するたびにも知らせる */
  | { type: 'DISCONNECTED' }
  /** 新しく購読したチャンネルを、サーバーが受け付けた。購読の前に配られた分は一覧を取り直して埋める（#112） */
  | { type: 'SUBSCRIBED'; channelIds: number[] }

export type Realtime = { setChannels: (ids: number[]) => void; typing: (channelId: number) => void; close: () => void }

const csrfToken = () => decodeURIComponent(/(?:^|; )XSRF-TOKEN=([^;]*)/.exec(document.cookie)?.[1] ?? '')

/** design.md §4.2 の接続。画面から送るのは、保存しない入力中だけ（ADR-0015） */
export function connectRealtime(onEvent: (event: RealtimeEvent) => void): Realtime {
  let wanted: number[] = []
  let closed = false
  const subscriptions = new Map<number, StompSubscription>()
  const receive = (frame: IMessage) => onEvent(JSON.parse(frame.body) as RealtimeEvent)
  // サーバーは同じ接続から来た物を順に処理するので、この返事が来たときには、その前に送った購読が登録済み（design.md §4.2）
  const whenReady = (then: () => void) => {
    const subscription = client.subscribe('/app/ready', () => {
      subscription.unsubscribe()
      then()
    })
  }

  const client = new Client({
    brokerURL: `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`,
    // サーバーが止まったとき、全員が短い間隔でつなぎに来ないように延ばしていく
    reconnectDelay: 2000,
    maxReconnectDelay: 30000,
    reconnectTimeMode: ReconnectionTimeMode.EXPONENTIAL,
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
      // 切られていた間の分は一覧を取り直して埋める。購読が受け付けられる前に取り直すと、その間に配られた分が抜ける
      whenReady(() => onEvent({ type: 'CONNECTED' }))
    },
    onWebSocketClose: () => {
      if (!closed) onEvent({ type: 'DISCONNECTED' })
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
    const added = wanted.filter((id) => !subscriptions.has(id))
    for (const id of added) subscriptions.set(id, client.subscribe(`/topic/channels/${id}`, receive))
    if (added.length > 0) whenReady(() => onEvent({ type: 'SUBSCRIBED', channelIds: added }))
  }

  client.activate()
  return {
    setChannels: (ids) => {
      wanted = ids
      sync()
    },
    typing: (channelId) => {
      if (client.connected) client.publish({ destination: `/app/channels/${channelId}/typing` })
    },
    close: () => {
      closed = true
      void client.deactivate()
    },
  }
}
