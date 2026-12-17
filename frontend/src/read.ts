import { createContext, useContext, useEffect } from 'react'

/** 「ここまで表示した」をサーバーに伝える。枠（Frame）が渡し、伝えた後に未読の数を取り直す */
export const ReadContext = createContext<(channelId: number, lastMessageId: number) => void>(() => {})

/** 画面に表示している間だけ、いちばん新しい番号を伝える（別のタブに隠れている間は未読のまま） */
export function useMarkRead(channelId: number, lastId: number | undefined) {
  const read = useContext(ReadContext)
  useEffect(() => {
    if (lastId === undefined) return
    const send = () => {
      if (!document.hidden) read(channelId, lastId)
    }
    send()
    document.addEventListener('visibilitychange', send)
    return () => document.removeEventListener('visibilitychange', send)
  }, [channelId, lastId, read])
}
