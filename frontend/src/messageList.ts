import type { Message } from './api.ts'
import type { RealtimeEvent } from './realtime.ts'

/** 同じ番号は置きかえて、番号の順（古い順）に並べる。送った答えと配信の両方が届いても 1 件になる */
export function merge(list: Message[], incoming: Message[]) {
  const byId = new Map([...list, ...incoming].map((m) => [m.id, m]))
  return [...byId.values()].sort((a, b) => a.id - b.id)
}

/** 届いた知らせのうち、今ある行を直す分（追加は置き場が違うので呼ぶ側がする） */
export function applyEvent(list: Message[], event: RealtimeEvent): Message[] {
  switch (event.type) {
    case 'MESSAGE_UPDATED':
      return list.map((m) => (m.id === event.messageId ? event.message : m))
    case 'MESSAGE_DELETED':
      return list.filter((m) => m.id !== event.messageId)
    case 'REPLY_COUNT_CHANGED':
      return list.map((m) => (m.id === event.messageId ? { ...m, replyCount: event.replyCount } : m))
    case 'REACTIONS_CHANGED':
      return list.map((m) => (m.id === event.messageId ? { ...m, reactions: event.reactions } : m))
    default:
      return list
  }
}

/**
 * 読み込みの答えに、読み込みの途中に届いた知らせを届いた順に重ねる（#112）。
 * 新着は accept が true のものだけ足す（置き場が違う返信や、間が抜けるときを呼ぶ側が決める）
 */
export function replay(list: Message[], events: RealtimeEvent[] | null, accept: (message: Message) => boolean) {
  return (events ?? []).reduce(
    (current, event) =>
      event.type === 'MESSAGE_CREATED'
        ? accept(event.message)
          ? merge(current, [event.message])
          : current
        : applyEvent(current, event),
    list,
  )
}
