import { useEffect, useMemo, useRef, type CSSProperties } from 'react'
import { faceSvg, glowOf, lookOffset } from './avatarFace.ts'

type Props = { loginId: string; displayName: string }

/** 指を離してから正面に戻るまで */
const HOME_AFTER = 400

/**
 * 顔がマウス（触れている指）の方向を向く、未設定のアバター。プロフィールだけで使う飾り（#136）。
 * 「動きを減らす」設定では動かさない
 */
function TrackingFace({ loginId, displayName }: Props) {
  const ref = useRef<HTMLSpanElement>(null)
  // 中身が変わらない限り同じオブジェクトにして、再描画で顔の向きを戻さない
  const html = useMemo(() => ({ __html: faceSvg(loginId) }), [loginId])

  useEffect(() => {
    const box = ref.current!
    const head = box.querySelector('[data-dicebear-component="head"]')
    if (!head) return
    const rest = head.getAttribute('transform') ?? ''
    const body = box.querySelector('[data-dicebear-component="body"]')?.getAttribute('transform') ?? ''
    const tilt = Number(/rotate\((-?[\d.]+)/.exec(body)?.[1] ?? 0)
    let timer: number | undefined

    const aim = (event: PointerEvent) => {
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
      window.clearTimeout(timer)
      const rect = box.getBoundingClientRect()
      const { x, y } = lookOffset(
        event.clientX - (rect.left + rect.width / 2),
        event.clientY - (rect.top + rect.height / 2),
        tilt,
      )
      head.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) ${rest}`)
    }
    const home = (delay: number) => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => head.setAttribute('transform', rest), delay)
    }
    // マウスはボタンを離しても場所が分かる。指は離すと分からないので正面に戻す
    const release = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') home(HOME_AFTER)
    }
    const leave = () => home(0)

    window.addEventListener('pointermove', aim)
    window.addEventListener('pointerdown', aim)
    window.addEventListener('pointerup', release)
    window.addEventListener('pointercancel', release)
    document.documentElement.addEventListener('mouseleave', leave)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pointermove', aim)
      window.removeEventListener('pointerdown', aim)
      window.removeEventListener('pointerup', release)
      window.removeEventListener('pointercancel', release)
      document.documentElement.removeEventListener('mouseleave', leave)
    }
  }, [html])

  return (
    <span
      className="avatar face"
      style={{ '--glow': glowOf(loginId) } as CSSProperties}
      role="img"
      aria-label="既定のアバター"
      data-initial={Array.from(displayName)[0]}
    >
      <span ref={ref} className="face-art" dangerouslySetInnerHTML={html} />
    </span>
  )
}

export default TrackingFace
