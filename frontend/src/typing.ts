import { createContext, useContext, useEffect, useRef, useState } from 'react'
import type { Listen } from './Messages.tsx'

/** 打っている間に知らせる間隔。サーバーは 2 秒より短い 2 通目を捨てる（ADR-0015） */
const TELL_EVERY = 3000
/** 続きが届かなければ消すまで。「やめた」は送られてこない */
const FORGET_AFTER = 5000

/** 「入力中」をサーバーに送る。枠（Frame）が接続を渡す */
export const TypingContext = createContext<(channelId: number) => void>(() => {})

/** 打つたびに呼ぶと、間隔を空けて知らせる。送信したら reset で数え直す */
export function useTellTyping(channelId: number) {
  const tell = useContext(TypingContext)
  const last = useRef(-Infinity)
  return {
    typed: () => {
      const now = Date.now()
      if (now - last.current < TELL_EVERY) return
      last.current = now
      tell(channelId)
    },
    reset: () => {
      last.current = -Infinity
    },
  }
}

/** このチャンネルで入力中の人の表示名（自分を除く） */
export function useTypingNames(channelId: number, loginId: string, listen: Listen) {
  const [names, setNames] = useState<Record<string, string>>({})

  useEffect(() => {
    const timers = new Map<string, number>()
    const forget = (who: string) => {
      window.clearTimeout(timers.get(who))
      timers.delete(who)
      setNames((before) => Object.fromEntries(Object.entries(before).filter(([id]) => id !== who)))
    }
    const stop = listen((event) => {
      if (!('channelId' in event) || event.channelId !== channelId) return
      if (event.type === 'MESSAGE_CREATED') {
        if (timers.has(event.message.author.loginId)) forget(event.message.author.loginId)
      } else if (event.type === 'TYPING' && event.loginId !== loginId) {
        window.clearTimeout(timers.get(event.loginId))
        timers.set(event.loginId, window.setTimeout(() => forget(event.loginId), FORGET_AFTER))
        setNames((before) => ({ ...before, [event.loginId]: event.displayName }))
      }
    })
    return () => {
      stop()
      timers.forEach((timer) => window.clearTimeout(timer))
    }
  }, [channelId, loginId, listen])

  return Object.values(names)
}

export function typingText(names: string[]) {
  if (names.length === 0) return ''
  return `${names.length > 2 ? `${names.length} 人` : `${names.join(' と ')} `}が入力中…`
}
