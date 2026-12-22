import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

type Props = {
  icon: LucideIcon
  title: string
  /** 次に何をするか */
  children?: ReactNode
  /** ボタンや行き先。1 つまで */
  action?: ReactNode
}

/** 何も無い画面。線の絵がゆっくり上下する（C の ③・#138） */
function EmptyState({ icon: Icon, title, children, action }: Props) {
  return (
    <div className="empty">
      <span className="picto" aria-hidden>
        <Icon />
      </span>
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {action}
    </div>
  )
}

export default EmptyState
