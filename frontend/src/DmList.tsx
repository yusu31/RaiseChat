import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router'
import { startDm, type Dm, type Member } from './api.ts'

type Props = { workspaceId: string; loginId: string; members: Member[]; dms: Dm[] }

/** 左の一覧の DM。他のメンバー全員と、退出した相手との過去の DM（docs/screen-design.md） */
function DmList({ workspaceId, loginId, members, dms }: Props) {
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const link = (channelId: number) => `/w/${workspaceId}/c/${channelId}`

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
      <h2>ダイレクトメッセージ</h2>
      {members
        .filter((m) => m.loginId !== loginId)
        .map((m) => {
          const dm = dms.find((d) => d.loginId === m.loginId)
          return dm ? (
            <NavLink key={m.loginId} className="item" to={link(dm.channelId)}>
              {m.displayName}
            </NavLink>
          ) : (
            <button key={m.loginId} type="button" className="item" onClick={() => void start(m.loginId)}>
              {m.displayName}
            </button>
          )
        })}
      {dms
        .filter((d) => d.left)
        .map((d) => (
          <NavLink key={d.loginId} className="item" to={link(d.channelId)}>
            {d.displayName}（退出済み）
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
