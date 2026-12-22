import type { CSSProperties } from 'react'
import { faceUri, glowOf, toneOf } from './avatarFace.ts'

type Props = {
  loginId: string
  displayName: string
  hasAvatar: boolean
  alt: string
  version?: number
  /** 横に名前があるときは飾り。読み上げで名前と重ねない */
  decorative?: boolean
}

/** アバター。未設定なら、人ごとの絵と表示名の 1 文字目を出す（AC-09・#136） */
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
      className="avatar face"
      data-tone={toneOf(loginId)}
      style={{ '--glow': glowOf(loginId) } as CSSProperties}
      data-initial={Array.from(displayName)[0]}
      {...(decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': '既定のアバター' })}
    >
      <img className="face-art" src={faceUri(loginId)} alt="" />
    </span>
  )
}

export default Avatar
