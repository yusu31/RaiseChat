import { useEffect, useState } from 'react'
import {
  channelLabel,
  deleteChannel,
  inviteToChannel,
  leaveChannel,
  listMembers,
  listParticipants,
  type Channel,
  type Participant,
} from './api.ts'
import Dialog from './Dialog.tsx'
import FormFoot from './FormFoot.tsx'
import Messages, { type Listen } from './Messages.tsx'
import { useSubmit } from './useSubmit.ts'

type Props = {
  workspaceId: number
  isOwner: boolean
  channel: Channel
  loginId: string
  listen: Listen
  onGone: () => void
}

/** S-04 チャンネル（docs/screen-design.md） */
function ChannelPage({ workspaceId, isOwner, channel, loginId, listen, onGone }: Props) {
  const [dialog, setDialog] = useState<'delete' | 'invite' | 'leave'>()
  const close = () => setDialog(undefined)

  return (
    <div className="channel">
      <div className="actions">
        {isOwner && channel.kind === 'PRIVATE' && (
          <button type="button" className="btn ghost" onClick={() => setDialog('invite')}>
            招待する
          </button>
        )}
        {channel.kind === 'PUBLIC' && <LeaveButton channelId={channel.id} onDone={onGone} />}
        {isOwner && (
          <button type="button" className="btn danger ghost" onClick={() => setDialog('delete')}>
            チャンネルを削除
          </button>
        )}
      </div>
      <Messages channelId={channel.id} loginId={loginId} listen={listen} />
      {dialog === 'delete' && <DeleteDialog channel={channel} onDone={onGone} onClose={close} />}
      {dialog === 'invite' && (
        <InviteDialog workspaceId={workspaceId} channelId={channel.id} onDone={close} onClose={close} />
      )}
    </div>
  )
}

function LeaveButton({ channelId, onDone }: { channelId: number; onDone: () => void }) {
  const { error, sending, submit } = useSubmit(() => leaveChannel(channelId), onDone)

  return (
    <form onSubmit={submit}>
      <button className="btn ghost" disabled={sending}>
        退出する
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}

function DeleteDialog({ channel, onDone, onClose }: { channel: Channel; onDone: () => void; onClose: () => void }) {
  const { error, sending, submit } = useSubmit(() => deleteChannel(channel.id), onDone)

  return (
    <Dialog title={`${channelLabel(channel)} を削除しますか`} onClose={onClose}>
      <form onSubmit={submit}>
        <p>このチャンネルは誰の一覧にも出なくなります。</p>
        <FormFoot error={error} sending={sending} label="削除する" danger onClose={onClose} />
      </form>
    </Dialog>
  )
}

type InviteProps = { workspaceId: number; channelId: number; onDone: () => void; onClose: () => void }

function InviteDialog({ workspaceId, channelId, onDone, onClose }: InviteProps) {
  const [candidates, setCandidates] = useState<Participant[]>()
  const [loadError, setLoadError] = useState('')
  const [loginId, setLoginId] = useState('')
  const { error, sending, submit } = useSubmit(() => inviteToChannel(channelId, loginId), onDone)

  useEffect(() => {
    Promise.all([listMembers(workspaceId), listParticipants(channelId)]).then(
      ([members, participants]) => {
        const already = new Set(participants.map((p) => p.loginId))
        setCandidates(members.filter((m) => !already.has(m.loginId)))
      },
      (e: Error) => setLoadError(e.message),
    )
  }, [workspaceId, channelId])

  return (
    <Dialog title="非公開チャンネルに招待" onClose={onClose}>
      <form onSubmit={submit}>
        {candidates?.length === 0 ? (
          <p>招待できるメンバーがいません</p>
        ) : (
          <label className="field">
            招待する人
            <select required value={loginId} onChange={(e) => setLoginId(e.target.value)}>
              <option value="">選んでください</option>
              {candidates?.map((c) => (
                <option key={c.loginId} value={c.loginId}>
                  {c.displayName}（@{c.loginId}）
                </option>
              ))}
            </select>
          </label>
        )}
        <FormFoot error={loadError || error} sending={sending} label="招待" onClose={onClose} />
      </form>
    </Dialog>
  )
}

export default ChannelPage
