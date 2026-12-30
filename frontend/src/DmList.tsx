import { Plus } from 'lucide-react'
import { useState } from 'react'
import { NavLink, useMatch, useNavigate } from 'react-router'
import { startDm, type Dm, type Member, type Unread } from './api.ts'
import Avatar from './Avatar.tsx'
import Badge from './Badge.tsx'
import Dialog from './Dialog.tsx'
import FormFoot from './FormFoot.tsx'
import PresenceDot from './PresenceDot.tsx'
import { useSubmit } from './useSubmit.ts'

/** 畳まずに出す人数。これより多いと「ほか N 人を表示」にまとめる */
const SHOWN = 5
/** 「ほか N 人を表示」で開いても、左に出すのはここまで。それより後の相手は窓で検索する */
const EXPANDED = 20

type Props = {
  workspaceId: string
  loginId: string
  members: Member[]
  dms: Dm[]
  unread: Unread[]
  online: Record<string, boolean>
  mentions: boolean
}

/** 名前の前の小さなアバター（飾り）。頭文字は CSS の ::after で描くので、読み上げの名前は名前だけ */
const mark = ({ loginId, displayName, hasAvatar }: Pick<Member, 'loginId' | 'displayName' | 'hasAvatar'>) => (
  <span className="mini" aria-hidden>
    <Avatar loginId={loginId} displayName={displayName ?? ''} hasAvatar={hasAvatar} alt="" decorative />
  </span>
)

/**
 * 左の一覧の DM。話したことのある相手（退出した相手との過去の DM を含む）を、サーバーが返す最近話した順に出す。
 * 多いときは上の SHOWN 人まで（開くと EXPANDED 人まで）。未読がある相手と、今開いている相手は畳まない（docs/screen-design.md）
 */
function DmList({ workspaceId, loginId, members, dms, unread, online, mentions }: Props) {
  const [expanded, setExpanded] = useState(false)
  const [starting, setStarting] = useState(false)
  const open = useMatch('/w/:wsId/c/:channelId')?.params.channelId
  const countOf = (channelId: number) => unread.find((u) => u.channelId === channelId)
  const upTo = (limit: number) =>
    dms.filter((d, i) => i < limit || String(d.channelId) === open || (countOf(d.channelId)?.unread ?? 0) > 0)
  const visible = upTo(expanded ? EXPANDED : SHOWN)
  // 開くと出てくる人数と、開いても出ない人数
  const folded = upTo(EXPANDED).length - upTo(SHOWN).length
  const beyond = dms.length - upTo(EXPANDED).length

  return (
    <>
      <h2>DM</h2>
      {visible.map((d) => (
        <NavLink key={d.loginId} className="item" to={`/w/${workspaceId}/c/${d.channelId}`}>
          {d.left ? mark(d) : <PresenceDot online={online[d.loginId] ?? false}>{mark(d)}</PresenceDot>}
          <span className="label">{d.left ? `${d.displayName}（退出済み）` : d.displayName}</span>
          <Badge count={countOf(d.channelId)} mentions={mentions} />
        </NavLink>
      ))}
      {expanded && beyond > 0 && (
        <button type="button" className="item more" onClick={() => setStarting(true)}>
          ほか {beyond} 人は検索で探す
        </button>
      )}
      {(folded > 0 || (expanded && dms.length > SHOWN)) && (
        <button type="button" className="item more" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? '少なく表示' : `ほか ${folded} 人を表示`}
        </button>
      )}
      <button type="button" className="item" onClick={() => setStarting(true)}>
        <Plus aria-hidden className="icon" />
        <span className="sr-only">＋</span> DM を始める
      </button>
      {starting && (
        <StartDialog
          workspaceId={workspaceId}
          partners={partnersOf(dms, members, loginId)}
          onClose={() => setStarting(false)}
        />
      )}
    </>
  )
}

type Partner = Pick<Member, 'loginId' | 'displayName' | 'hasAvatar'> & { leftChannelId?: number }

/** 選べる相手。話したことのある相手を最近の順に先に、続けて残りのメンバー。退出した相手は過去の DM を開く */
function partnersOf(dms: Dm[], members: Member[], me: string): Partner[] {
  const talked = new Set(dms.map((d) => d.loginId))
  return [
    ...dms.map((d) => ({ ...d, leftChannelId: d.left ? d.channelId : undefined })),
    ...members.filter((m) => m.loginId !== me && !talked.has(m.loginId)),
  ]
}

/** 大文字小文字・全角半角の違いと、先頭の @ を気にせず比べる */
const normalize = (text: string) => text.normalize('NFKC').trim().replace(/^@/, '').toLowerCase()

type StartProps = { workspaceId: string; partners: Partner[]; onClose: () => void }

/** 相手を選んで DM を始める。もう DM がある相手なら、その DM を開く（API が同じ DM を返す） */
function StartDialog({ workspaceId, partners, onClose }: StartProps) {
  const [query, setQuery] = useState('')
  const [partner, setPartner] = useState('')
  const navigate = useNavigate()
  const wanted = normalize(query)
  const matches = partners.filter(
    (p) => normalize(p.displayName).includes(wanted) || normalize(p.loginId).includes(wanted),
  )
  // 絞り込みで見えなくなった相手は送らない。1 人だけ残ったら、その人を選んだことにする
  const chosen = matches.find((p) => p.loginId === partner) ?? (matches.length === 1 ? matches[0] : undefined)
  const { error, sending, submit } = useSubmit(
    async () => {
      if (!chosen) throw new Error('相手を選んでください')
      return chosen.leftChannelId ?? (await startDm(Number(workspaceId), chosen.loginId)).channelId
    },
    (channelId: number) => {
      onClose()
      void navigate(`/w/${workspaceId}/c/${channelId}`)
    },
  )

  return (
    <Dialog title="DM を始める" onClose={onClose}>
      <form onSubmit={submit}>
        {partners.length === 0 ? (
          <p>ほかのメンバーがいません。メンバーを招待すると始められます</p>
        ) : (
          <>
            <label className="field">
              相手を名前か ID で探す
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
            {matches.length === 0 ? (
              <p role="status">当てはまる相手がいません</p>
            ) : (
              <fieldset className="partners">
                <legend className="sr-only">相手</legend>
                {matches.map((p) => (
                  <label key={p.loginId}>
                    <input
                      type="radio"
                      name="partner"
                      required
                      value={p.loginId}
                      checked={chosen?.loginId === p.loginId}
                      onChange={() => setPartner(p.loginId)}
                    />
                    {mark(p)}
                    <span>
                      {p.displayName} <small>@{p.loginId}</small>
                      {p.leftChannelId !== undefined && <small>（退出済み）</small>}
                    </span>
                  </label>
                ))}
              </fieldset>
            )}
          </>
        )}
        <FormFoot error={error} sending={sending} label="始める" onClose={onClose} />
      </form>
    </Dialog>
  )
}

export default DmList
