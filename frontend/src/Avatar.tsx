/**
 * 人ごとのアバターの地の番号（1〜6。theme.css の --rc-avatar-1〜6）。ログイン ID で決めるので、どの画面でも同じ人は同じ色。
 * 飾りなので、値が欠けていても画面を落とさない（欠けたら 1 色目）
 */
export function toneOf(loginId: string | undefined): number {
  let h = 0
  for (const c of loginId ?? '') h = (h * 31 + c.codePointAt(0)!) >>> 0
  return (h % 6) + 1
}

type Props = {
  loginId: string
  displayName: string
  hasAvatar: boolean
  alt: string
  version?: number
  /** 横に名前があるときは飾り。読み上げで名前と重ねない */
  decorative?: boolean
}

/** アバター。未設定なら、表示名の 1 文字目を既定の画像にする（AC-09）。地の色は人ごと（data-tone を index.css が読む） */
function Avatar({ loginId, displayName, hasAvatar, alt, version, decorative = false }: Props) {
  return hasAvatar ? (
    <img
      className="avatar"
      alt={decorative ? '' : alt}
      aria-hidden={decorative || undefined}
      src={`/api/users/${loginId}/avatar${version === undefined ? '' : `?v=${version}`}`}
    />
  ) : (
    <span
      className="avatar"
      data-tone={toneOf(loginId)}
      {...(decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': '既定のアバター' })}
    >
      {Array.from(displayName)[0]}
    </span>
  )
}

export default Avatar
