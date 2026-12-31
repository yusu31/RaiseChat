import { beforeEach, expect, test, vi } from 'vitest'
import { connectRealtime, type RealtimeEvent } from './realtime.ts'

type Handler = (frame: { body: string }) => void
type Options = {
  onConnect: () => void
  onWebSocketClose: () => void
  reconnectDelay: number
  maxReconnectDelay: number
  reconnectTimeMode: number
}
type Fake = {
  options: Options
  published: { destination: string }[]
  publish: (frame: { destination: string }) => void
  connected: boolean
  onConnect: () => void
  subscribed: string[]
  unsubscribed: string[]
  handlers: Map<string, Handler>
  activate: () => void
  deactivate: () => void
  subscribe: (destination: string, handler: Handler) => { unsubscribe: () => void }
}

let fake: Fake
// new で呼ばれると、返した物が Client の代わりになる
vi.mock('@stomp/stompjs', () => ({
  ReconnectionTimeMode: { LINEAR: 0, EXPONENTIAL: 1 },
  Client: function (options: Options) {
    fake = {
      options,
      published: [],
      publish: (frame) => fake.published.push(frame),
      connected: false,
      onConnect: options.onConnect,
      subscribed: [],
      unsubscribed: [],
      handlers: new Map(),
      activate: () => {},
      deactivate: () => {},
      subscribe: (destination: string, handler: Handler) => {
        fake.subscribed.push(destination)
        fake.handlers.set(destination, handler)
        return { unsubscribe: () => fake.unsubscribed.push(destination) }
      },
    }
    return fake
  },
}))

let events: RealtimeEvent[]
beforeEach(() => {
  events = []
})

/** サーバーが受け付け済みの返事を返す */
const ready = () => fake.handlers.get('/app/ready')!({ body: 'ready' })

const connect = () => {
  const realtime = connectRealtime((event) => events.push(event))
  fake.connected = true
  fake.onConnect()
  return realtime
}

test('つないだら個人あての 2 つを購読し、受け付け済みの返事が来てから CONNECTED を知らせる', () => {
  connect()
  expect(fake.subscribed).toEqual(['/user/queue/notifications', '/user/queue/dm', '/app/ready'])
  // 返事の前に一覧を取り直すと、購読の前に配られた分が抜けるので、まだ知らせない（#112）
  expect(events).toEqual([])
  ready()
  expect(events).toEqual([{ type: 'CONNECTED' }])
  expect(fake.unsubscribed).toEqual(['/app/ready'])
})

test('新しく購読したチャンネルは、受け付け済みの返事のあとに SUBSCRIBED で知らせる', () => {
  const realtime = connect()
  ready()
  fake.subscribed = []
  realtime.setChannels([10])
  expect(fake.subscribed).toEqual(['/topic/channels/10', '/app/ready'])
  ready()
  realtime.setChannels([10, 11])
  // 前から購読しているチャンネルは数えない
  expect(fake.subscribed).toEqual(['/topic/channels/10', '/app/ready', '/topic/channels/11', '/app/ready'])
  ready()
  expect(events.slice(1)).toEqual([
    { type: 'SUBSCRIBED', channelIds: [10] },
    { type: 'SUBSCRIBED', channelIds: [11] },
  ])
})

test('新しいチャンネルが無いときは、受け付け済みの返事を求めず SUBSCRIBED も知らせない', () => {
  const realtime = connect()
  ready()
  realtime.setChannels([10])
  ready()
  fake.subscribed = []
  realtime.setChannels([10])
  realtime.setChannels([])
  expect(fake.subscribed).toEqual([])
  expect(events.filter((e) => e.type === 'SUBSCRIBED')).toHaveLength(1)
})

test('切れるたびに DISCONNECTED を知らせ、自分で閉じた後は知らせない', () => {
  const realtime = connect()
  fake.options.onWebSocketClose()
  fake.options.onWebSocketClose()
  expect(events).toEqual([{ type: 'DISCONNECTED' }, { type: 'DISCONNECTED' }])
  realtime.close()
  fake.options.onWebSocketClose()
  expect(events).toHaveLength(2)
})

test('つなぎ直しは 2 秒から始めて 2 倍ずつ延ばし、30 秒で頭打ちにする', () => {
  connect()
  expect(fake.options).toMatchObject({ reconnectDelay: 2000, maxReconnectDelay: 30000, reconnectTimeMode: 1 })
})

test('入力中は宛先だけを送り、つながっていないときは送らない', () => {
  const realtime = connect()
  realtime.typing(10)
  expect(fake.published).toEqual([{ destination: '/app/channels/10/typing' }])
  fake.connected = false
  realtime.typing(10)
  expect(fake.published).toHaveLength(1)
})
