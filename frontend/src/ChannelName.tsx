import { Hash, Lock } from 'lucide-react'
import { channelSymbol, type Channel } from './api.ts'

/** チャンネルの記号と名前。記号はアイコンで見せ、読み上げの名前は「# 名前」「🔒 名前」（🔒 は非公開） */
function ChannelName({ channel }: { channel: Pick<Channel, 'name' | 'kind'> }) {
  const Icon = channel.kind === 'PRIVATE' ? Lock : Hash
  return (
    <>
      <Icon aria-hidden className="icon" />
      <span className="sr-only">{channelSymbol(channel)}</span> <span className="label">{channel.name}</span>
    </>
  )
}

export default ChannelName
