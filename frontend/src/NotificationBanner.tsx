import { useState } from 'react'

const CLOSED = 'raisechat-notification-guide-closed'

// 保存場所が使えないブラウザ（設定で止めているなど）でも、帯のせいで画面を落とさない
const wasClosed = () => {
  try {
    return localStorage.getItem(CLOSED) !== null
  } catch {
    return false
  }
}
const remember = () => {
  try {
    localStorage.setItem(CLOSED, '1')
  } catch {
    // 覚えられなくても、今の画面では閉じる
  }
}

type Props = { permission?: NotificationPermission; onChange: (permission: NotificationPermission) => void }

/** ブラウザ通知の帯。許可を求める前・返事を待つ間・ブロックされたときで、次にすることを伝える（ADR-0004） */
function NotificationBanner({ permission, onChange }: Props) {
  const [asking, setAsking] = useState(false)
  const [closed, setClosed] = useState(wasClosed)

  async function ask() {
    setAsking(true)
    try {
      onChange(await Notification.requestPermission())
    } catch {
      // 求められなかったときは、帯を残してもう一度押せるようにする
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
            remember()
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
