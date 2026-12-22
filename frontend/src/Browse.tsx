import { Compass } from 'lucide-react'
import { useEffect, useState } from 'react'
import EmptyState from './EmptyState.tsx'
import { ApiError, joinChannel, leaveChannel, listPublicChannels, type PublicChannel } from './api.ts'

type Props = { workspaceId: number; onChanged: () => void; onLost: () => void }

/** S-06 公開チャンネルを探す */
function Browse({ workspaceId, onChanged, onLost }: Props) {
  const [channels, setChannels] = useState<PublicChannel[]>()
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)

  useEffect(() => {
    listPublicChannels(workspaceId).then(setChannels, (e: Error) => {
      if (e instanceof ApiError && e.status === 404) onLost()
      else setError(e.message)
    })
  }, [workspaceId, version, onLost])

  // 削除されていた場合も、取り直せば一覧から消える
  async function toggle(channel: PublicChannel) {
    setError('')
    try {
      await (channel.joined ? leaveChannel : joinChannel)(channel.id)
      onChanged()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
    setVersion((v) => v + 1)
  }

  return (
    <div className="content">
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {channels?.length === 0 && (
        <EmptyState icon={Compass} title="公開チャンネルはありません">
          オーナーが追加すると、ここに出ます
        </EmptyState>
      )}
      <ul className="rows">
        {channels?.map((channel) => (
          <li key={channel.id} className="row">
            <div className="who">
              <b className="mono"># {channel.name}</b>
              <div className="sub mono">{channel.memberCount} 人</div>
            </div>
            <button
              type="button"
              className={channel.joined ? 'btn ghost sm' : 'btn sm'}
              onClick={() => void toggle(channel)}
            >
              {channel.joined ? '退出する' : '参加する'}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default Browse
