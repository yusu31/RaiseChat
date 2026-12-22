import { SearchX } from 'lucide-react'
import { useEffect, useState } from 'react'
import EmptyState from './EmptyState.tsx'
import { Link, useSearchParams } from 'react-router'
import { searchMessages, type Hit } from './api.ts'
import ChannelName from './ChannelName.tsx'
import MessageBody from './MessageBody.tsx'
import { formatTime } from './time.ts'

const place = (hit: Hit) =>
  hit.channelKind === 'DM' ? (
    `DM: ${hit.dmPartner}`
  ) : (
    <ChannelName channel={{ name: hit.channelName ?? '', kind: hit.channelKind }} />
  )

/** 返信は親の場所を開いて、スレッドも開く */
const link = (workspaceId: number, hit: Hit) =>
  `/w/${workspaceId}/c/${hit.channelId}?around=${hit.parentId ?? hit.messageId}` +
  (hit.parentId ? `&thread=${hit.parentId}` : '')

/** S-08 検索の結果（docs/screen-design.md） */
function SearchPage({ workspaceId }: { workspaceId: number }) {
  const q = useSearchParams()[0].get('q') ?? ''
  // どの語の結果かを覚えて、前の語の結果を出さない
  const [result, setResult] = useState<{ q: string; hits?: Hit[]; error?: string }>()

  useEffect(() => {
    let stale = false
    searchMessages(workspaceId, q).then(
      (hits) => {
        if (!stale) setResult({ q, hits })
      },
      (e: Error) => {
        if (!stale) setResult({ q, error: e.message })
      },
    )
    return () => {
      stale = true
    }
  }, [workspaceId, q])

  if (result?.q !== q) return <p>探しています…</p>
  if (!result.hits)
    return (
      <p className="error" role="alert">
        {result.error}
      </p>
    )
  if (result.hits.length === 0)
    return (
      <EmptyState icon={SearchX} title="見つかりませんでした">
        参加しているチャンネルと自分の DM だけを探します
      </EmptyState>
    )

  return (
    <div className="content">
      <p className="sub">{`「${q}」の検索結果 ${result.hits.length} 件`}</p>
      <ul className="rows">
        {result.hits.map((hit) => (
          <li key={hit.messageId} className="row">
            <Link className="who hit-link" to={link(workspaceId, hit)}>
              <span className="hit-meta">
                <b className="mono">{place(hit)}</b> {hit.author.displayName}{' '}
                <span className="sub mono">{formatTime(hit.createdAt)}</span>
              </span>
              {/* リンクの中にリンクは置けない */}
              <MessageBody body={hit.body} mentions={[]} noLinks />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default SearchPage
