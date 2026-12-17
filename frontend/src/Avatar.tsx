type Props = { loginId: string; displayName: string; hasAvatar: boolean; alt: string; version?: number }

/** アバター。未設定なら、表示名の 1 文字目を既定の画像にする（AC-09） */
function Avatar({ loginId, displayName, hasAvatar, alt, version }: Props) {
  return hasAvatar ? (
    <img
      className="avatar"
      alt={alt}
      src={`/api/users/${loginId}/avatar${version === undefined ? '' : `?v=${version}`}`}
    />
  ) : (
    <span className="avatar" role="img" aria-label="既定のアバター">
      {Array.from(displayName)[0]}
    </span>
  )
}

export default Avatar
