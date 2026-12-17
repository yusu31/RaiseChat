import type { Unread } from './api.ts'

/** 未読の数。ブラウザ通知を許可していない間は、メンションの数も赤で出す（AC-54） */
function Badge({ count, mentions }: { count?: Unread; mentions: boolean }) {
  if (!count) return null
  return (
    <>
      {count.unread > 0 && (
        <span className="badge" title="未読">
          {count.unread}
        </span>
      )}
      {mentions && count.mentions > 0 && (
        <span className="badge mention" title="メンション">
          @{count.mentions}
        </span>
      )}
    </>
  )
}

export default Badge
