import type { CSSProperties } from 'react'
import { colorOf, iconOf } from './workspaceStyle.ts'

type Props = { icon: string; color: string; size?: 'sm' | 'lg' }

/** ワークスペースの顔（燐光のランプ）。絵と色はオーナーが選ぶ。意味は隣の名前が伝えるので読み上げない */
function WorkspaceLamp({ icon, color, size = 'sm' }: Props) {
  const { Icon } = iconOf(icon)
  return (
    <span className={`lamp ${size}`} style={{ '--c': colorOf(color) } as CSSProperties} aria-hidden>
      <Icon />
    </span>
  )
}

export default WorkspaceLamp
