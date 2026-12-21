import { useState } from 'react'

const CLOSED = 'raisechat-notification-guide-closed'

type Props = { permission?: NotificationPermission; onChange: (permission: NotificationPermission) => void }

/** ブラウザ通知の帯。許可を求める前・返事を待つ間・ブロックされたときで、次にすることを伝える（ADR-0004） */
function NotificationBanner({ permission, onChange }: Props) {
  const [asking, setAsking] = useState(false)
  const [closed, setClosed] = useState(() => localStorage.getItem(CLOSED) !== null)

  async function ask() {
    setAsking(true)
    try {
      onChange(await Notification.requestPermission())
    } finally {
      setAsking(false)
    }
  }

  if (permission === 'default')
    return (
      <p className="banner">
        <span>
          {asking
            ? 'アドレス欄の近くに出る確認で「許可」を選んでください'
            : 'メンションをブラウザの通知で受け取れます'}
        </span>
        <button type="button" className="btn ghost sm" disabled={asking} onClick={() => void ask()}>
          通知を許可
        </button>
      </p>
    )

  // ブロックされた後は、画面からもう一度求めることができない（ブラウザの決まり）
  if (permission === 'denied' && !closed)
    return (
      <p className="banner" role="status">
        <span>
          通知がブロックされています。アドレス欄の左のアイコンで「通知」を「許可」に変え、読み込み直してください
        </span>
        <button
          type="button"
          className="btn ghost sm"
          aria-label="案内を閉じる"
          onClick={() => {
            localStorage.setItem(CLOSED, '1')
            setClosed(true)
          }}
        >
          閉じる
        </button>
      </p>
    )
  return null
}

export default NotificationBanner
