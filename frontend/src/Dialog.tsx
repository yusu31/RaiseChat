import { useEffect, useRef, type ReactNode } from 'react'

type Props = { title: string; onClose: () => void; children: ReactNode }

/** 確認の窓（docs/screen-design.md）。ブラウザの dialog を使い、Esc と焦点の移動はブラウザに任せる */
function Dialog({ title, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog || dialog.open) return
    // jsdom には showModal が無いので、開くだけにする
    if (typeof dialog.showModal === 'function') dialog.showModal()
    else dialog.open = true
  }, [])

  return (
    <dialog ref={ref} aria-label={title} onClose={onClose}>
      <h2>{title}</h2>
      {children}
    </dialog>
  )
}

export default Dialog
