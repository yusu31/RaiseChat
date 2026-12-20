import { beforeEach, expect, test, vi } from 'vitest'
import { connectRealtime, type RealtimeEvent } from './realtime.ts'

type Handler = (frame: { body: string }) => void
type Fake = {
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
  Client: function (options: { onConnect: () => void }) {
    fake = {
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
