import { useEffect, useState, type FormEvent } from 'react'
import { ApiError, inviteMember, kickMember, listMembers, type Member } from './api.ts'
import Avatar from './Avatar.tsx'
import Dialog from './Dialog.tsx'

type Props = { workspaceId: number; isOwner: boolean; onLost: () => void }

/** S-07 メンバー一覧（docs/screen-design.md）。ボタンの出し分けは使いやすさのためで、拒否は API がする */
function Members({ workspaceId, isOwner, onLost }: Props) {
  const [members, setMembers] = useState<Member[]>()
  const [error, setError] = useState('')
  const [inviting, setInviting] = useState(false)
  const [target, setTarget] = useState<Member>()
  // 招待や退出のたびに増やして、一覧を取り直す
  const [version, setVersion] = useState(0)

  useEffect(() => {
    listMembers(workspaceId).then(setMembers, (e: Error) => {
      if (e instanceof ApiError && e.status === 404) onLost()
      else setError(e.message)
    })
  }, [workspaceId, version, onLost])

  function done() {
    setInviting(false)
    setTarget(undefined)
    setVersion((v) => v + 1)
  }

  if (error) {
    return (
      <p className="error" role="alert">
        {error}
      </p>
    )
  }
  if (!members) return <p>読み込み中…</p>

  return (
    <div className="content">
      {isOwner && (
        <button type="button" className="btn" onClick={() => setInviting(true)}>
          招待する
        </button>
      )}
      <ul className="rows">
        {members.map((member) => (
          <li key={member.loginId} className="row">
            <Avatar {...member} alt={`${member.displayName}のアバター`} />
            <div className="who">
              <b>{member.displayName}</b> <span>@{member.loginId}</span>
              <div>{member.statusText}</div>
            </div>
            <span>{member.role === 'OWNER' ? 'オーナー' : 'メンバー'}</span>
            {isOwner && member.role !== 'OWNER' && (
              <button type="button" className="btn danger" onClick={() => setTarget(member)}>
                退出させる
              </button>
            )}
          </li>
        ))}
      </ul>
      {inviting && <InviteDialog workspaceId={workspaceId} onDone={done} onClose={() => setInviting(false)} />}
      {target && (
        <KickDialog workspaceId={workspaceId} target={target} onDone={done} onClose={() => setTarget(undefined)} />
      )}
    </div>
  )
}

/** 窓の中で送る。失敗したら理由を出して、窓は閉じない */
function useSubmit(action: () => Promise<void>, onDone: () => void) {
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setSending(true)
    setError('')
    try {
      await action()
      onDone()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      setSending(false)
    }
  }

  return { error, sending, submit: (event: FormEvent) => void submit(event) }
}

type DialogProps = { workspaceId: number; onDone: () => void; onClose: () => void }

function InviteDialog({ workspaceId, onDone, onClose }: DialogProps) {
  const [loginId, setLoginId] = useState('')
  const { error, sending, submit } = useSubmit(() => inviteMember(workspaceId, loginId), onDone)

  return (
    <Dialog title="ワークスペースに招待" onClose={onClose}>
      <form onSubmit={submit}>
        <label className="field">
          相手のユーザーID
          <input required value={loginId} onChange={(e) => setLoginId(e.target.value)} />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="foot">
          <button type="button" className="link" onClick={onClose}>
            やめる
          </button>
          <button className="btn" disabled={sending}>
            招待
          </button>
        </div>
      </form>
    </Dialog>
  )
}

function KickDialog({ workspaceId, target, onDone, onClose }: DialogProps & { target: Member }) {
  const { error, sending, submit } = useSubmit(() => kickMember(workspaceId, target.loginId), onDone)

  return (
    <Dialog title={`${target.displayName}さんを退出させますか`} onClose={onClose}>
      <form onSubmit={submit}>
        <p>このワークスペースの中を見られなくなります。</p>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="foot">
          <button type="button" className="link" onClick={onClose}>
            やめる
          </button>
          <button className="btn danger" disabled={sending}>
            退出させる
          </button>
        </div>
      </form>
    </Dialog>
  )
}

export default Members
