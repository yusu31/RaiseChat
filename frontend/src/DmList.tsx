import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router'
import { startDm, type Dm, type Member, type Unread } from './api.ts'
import { toneOf } from './Avatar.tsx'
import Badge from './Badge.tsx'

type Props = {
  workspaceId: string
  loginId: string
  members: Member[]
  dms: Dm[]
  unread: Unread[]
  mentions: boolean
}

/** 左の一覧の DM。他のメンバー全員と、退出した相手との過去の DM（docs/screen-design.md） */
function DmList({ workspaceId, loginId, members, dms, unread, mentions }: Props) {
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const link = (channelId: number) => `/w/${workspaceId}/c/${channelId}`
  // 名前の前の小さなアバター（飾り）。未設定なら頭文字で、CSS の ::before で描くので、文字の中身と読み上げの名前は名前だけ
  const mark = ({ loginId, displayName, hasAvatar }: Pick<Member, 'loginId' | 'displayName' | 'hasAvatar'>) =>
    hasAvatar ? (
      <img className="mini-avatar" src={`/api/users/${loginId}/avatar`} alt="" aria-hidden />
    ) : (
      <span className="mini-avatar" data-tone={toneOf(loginId)} data-initial={Array.from(displayName ?? '')[0]} aria-hidden />
    )
  const badge = (channelId: number) => (
    <Badge count={unread.find((u) => u.channelId === channelId)} mentions={mentions} />
  )

  async function start(partner: string) {
    setError('')
    try {
      const dm = await startDm(Number(workspaceId), partner)
      void navigate(link(dm.channelId))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <>
      <h2>DM</h2>
      {members
        .filter((m) => m.loginId !== loginId)
        .map((m) => {
          const dm = dms.find((d) => d.loginId === m.loginId)
          return dm ? (
            <NavLink key={m.loginId} className="item" to={link(dm.channelId)}>
              {mark(m)}
              <span className="label">{m.displayName}</span>
              {badge(dm.channelId)}
            </NavLink>
          ) : (
            <button key={m.loginId} type="button" className="item" onClick={() => void start(m.loginId)}>
              {mark(m)}
              <span className="label">{m.displayName}</span>
            </button>
          )
        })}
      {dms
        .filter((d) => d.left)
        .map((d) => (
          <NavLink key={d.loginId} className="item" to={link(d.channelId)}>
            {mark(d)}
            <span className="label">{d.displayName}（退出済み）</span>
            {badge(d.channelId)}
          </NavLink>
        ))}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  )
}

export default DmList
