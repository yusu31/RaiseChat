import type { ReactNode } from 'react'

type Props = {
  online: boolean
  /** オフラインも読み上げるか。左の一覧では、名前が長くならないようにオンラインだけ */
  spellOffline?: boolean
  /** 点を付けるアバター */
  children: ReactNode
}

/** 在席の印（F-21）。オンラインは塗り、オフラインは枠だけにして、色だけに頼らない */
function PresenceDot({ online, spellOffline = false, children }: Props) {
  const label = online ? 'オンライン' : 'オフライン'
  return (
    <span className="presence" title={label}>
      {children}
      <i className={online ? 'dot on' : 'dot'} aria-hidden />
      {(online || spellOffline) && <span className="sr-only">{label}</span>}
    </span>
  )
}

export default PresenceDot
