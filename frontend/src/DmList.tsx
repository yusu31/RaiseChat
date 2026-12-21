import { Plus } from 'lucide-react'
import { useState } from 'react'
import { NavLink, useMatch, useNavigate } from 'react-router'
import { startDm, type Dm, type Member, type Unread } from './api.ts'
import { toneOf } from './Avatar.tsx'
import Badge from './Badge.tsx'
import Dialog from './Dialog.tsx'
import FormFoot from './FormFoot.tsx'
import { useSubmit } from './useSubmit.ts'

/** 畳まずに出す人数。これより多いと「ほか N 人を表示」にまとめる */
const SHOWN = 5

type Props = {
  workspaceId: string
  loginId: string
  members: Member[]
  dms: Dm[]
  unread: Unread[]
  mentions: boolean
}

/** 名前の前の小さなアバター（飾り）。未設定なら頭文字で、CSS の ::before で描くので、文字の中身と読み上げの名前は名前だけ */
const mark = ({ loginId, displayName, hasAvatar }: Pick<Member, 'loginId' | 'displayName' | 'hasAvatar'>) =>
  hasAvatar ? (
    <img className="mini-avatar" src={`/api/users/${loginId}/avatar`} alt="" aria-hidden />
  ) : (
    <span className="mini-avatar" data-tone={toneOf(loginId)} data-initial={Array.from(displayName ?? '')[0]} aria-hidden />
  )

/**
 * 左の一覧の DM。話したことのある相手（退出した相手との過去の DM を含む）を、サーバーが返す最近話した順に出す。
 * 多いときは上の SHOWN 人まで。未読がある相手と、今開いている相手は畳まない（docs/screen-design.md）
 */
function DmList({ workspaceId, loginId, members, dms, unread, mentions }: Props) {
  const [expanded, setExpanded] = useState(false)
  const [starting, setStarting] = useState(false)
  const open = useMatch('/w/:wsId/c/:channelId')?.params.channelId
  const countOf = (channelId: number) => unread.find((u) => u.channelId === channelId)
  const visible = dms.filter(
    (d, i) => expanded || i < SHOWN || String(d.channelId) === open || (countOf(d.channelId)?.unread ?? 0) > 0,
  )
  const hidden = dms.length - visible.length

  return (
    <>
      <h2>DM</h2>
      {visible.map((d) => (
        <NavLink key={d.loginId} className="item" to={`/w/${workspaceId}/c/${d.channelId}`}>
          {mark(d)}
          <span className="label">{d.left ? `${d.displayName}（退出済み）` : d.displayName}</span>
          <Badge count={countOf(d.channelId)} mentions={mentions} />
        </NavLink>
      ))}
      {(hidden > 0 || (expanded && dms.length > SHOWN)) && (
        <button type="button" className="item more" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? '少なく表示' : `ほか ${hidden} 人を表示`}
        </button>
      )}
      <button type="button" className="item" onClick={() => setStarting(true)}>
        <Plus aria-hidden className="icon" />
        <span className="sr-only">＋</span> DM を始める
      </button>
      {starting && (
        <StartDialog
          workspaceId={workspaceId}
          partners={members.filter((m) => m.loginId !== loginId)}
          onClose={() => setStarting(false)}
        />
      )}
    </>
  )
}

type StartProps = { workspaceId: string; partners: Member[]; onClose: () => void }

/** 相手を選んで DM を始める。もう DM がある相手なら、その DM を開く（API が同じ DM を返す） */
function StartDialog({ workspaceId, partners, onClose }: StartProps) {
  const [partner, setPartner] = useState('')
  const navigate = useNavigate()
  const { error, sending, submit } = useSubmit(
    () => startDm(Number(workspaceId), partner),
    (dm: Dm) => {
      onClose()
      void navigate(`/w/${workspaceId}/c/${dm.channelId}`)
    },
  )

  return (
    <Dialog title="DM を始める" onClose={onClose}>
      <form onSubmit={submit}>
        {partners.length === 0 ? (
          <p>ほかのメンバーがいません。メンバーを招待すると始められます</p>
        ) : (
          <label className="field">
            相手
            <select required value={partner} onChange={(e) => setPartner(e.target.value)}>
              <option value="">選んでください</option>
              {partners.map((m) => (
                <option key={m.loginId} value={m.loginId}>
                  {m.displayName}（@{m.loginId}）
                </option>
              ))}
            </select>
          </label>
        )}
        <FormFoot error={error} sending={sending} label="始める" onClose={onClose} />
      </form>
    </Dialog>
  )
}

export default DmList
