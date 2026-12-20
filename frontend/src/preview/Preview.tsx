import { Hash, MessageSquare, Paperclip, Pencil, SendHorizontal, SmilePlus, Trash2, Users } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { flagOn, pickAccent } from './accent'
import { pickLook } from './looks'
import { RichPreview } from './RichPreview'

// 色の案を同じ画面・同じデータで比べる。?accent=a〜f で切り替え（それ以外は a）、?hover=1 で 2 件目の操作の箱を出したままにする
// ?rich=1 で部品を足した見本（RichPreview）、?empty=1 でその空の状態（Issue #100）
// ?look=01〜20 で作風を当てる（部品を足した見本になる。Issue #102）
const params = new URLSearchParams(location.search)
const accent = pickAccent(params.get('accent'))
const pinHover = flagOn(params.get('hover'))
const rich = flagOn(params.get('rich'))
const empty = flagOn(params.get('empty'))
const look = pickLook(params.get('look'))

const channels = [
  { name: '全体', unread: 0, selected: false },
  { name: '設計の相談', unread: 0, selected: true },
  { name: '雑談', unread: 3, selected: false },
  { name: 'お知らせ', unread: 0, selected: false },
]
const dms = [
  { name: '鈴木', unread: 1 },
  { name: '田中', unread: 0 },
]
const messages = [
  { who: '佐藤', time: '10:02', body: 'ログイン画面の文言、これで大丈夫そうですか？', reaction: null },
  { who: '鈴木', time: '10:05', body: '大丈夫です。エラーのときの文だけ、もう少し短くしたいです。', reaction: '👍 2' },
  { who: '鈴木', time: '10:05', body: '「ID かパスワードが違います」くらいで。', reaction: null, continued: true },
  { who: '田中', time: '10:11', body: '了解です。夕方までに直して PR を出します。', reaction: null },
]

export function Preview() {
  if (rich || look) return <RichPreview accent={accent} pinHover={pinHover} empty={empty} look={look} />
  return (
    <TooltipProvider>
      <div data-accent={accent} className="flex h-dvh text-body text-text">
        <Sidebar />
        <main className="flex min-w-0 flex-1 flex-col bg-bg">
          <header className="flex h-12 items-center gap-2 border-b border-border px-4">
            <Hash className="size-5 text-text-muted" aria-hidden />
            <h1 className="text-title">設計の相談</h1>
            <span className="ml-auto flex items-center gap-1 text-meta text-text-muted">
              <Users className="size-4" aria-hidden />3 人
            </span>
          </header>
          <ol className="flex-1 overflow-y-auto py-4">
            <li className="my-2 flex items-center gap-3 px-4 text-meta text-text-muted">
              <span className="h-px flex-1 bg-border" />
              12月18日（木）
              <span className="h-px flex-1 bg-border" />
            </li>
            {messages.map((m, i) => (
              <Message key={i} {...m} hovered={pinHover && i === 1} />
            ))}
          </ol>
          <Composer />
        </main>
      </div>
    </TooltipProvider>
  )
}

function Sidebar() {
  return (
    <nav className="flex w-64 shrink-0 flex-col gap-4 border-r border-border bg-sidebar py-3 text-sidebar text-sidebar-text">
      <div className="px-4 text-title">RaiseTech 特級</div>
      <Section title="チャンネル">
        {channels.map((c) => (
          <SidebarItem key={c.name} icon={<Hash className="size-4" aria-hidden />} {...c} />
        ))}
      </Section>
      <Section title="ダイレクトメッセージ">
        {dms.map((d) => (
          <SidebarItem
            key={d.name}
            icon={<span className="size-2 rounded-full bg-sidebar-text-muted" aria-hidden />}
            selected={false}
            {...d}
          />
        ))}
      </Section>
    </nav>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="px-4 pb-1 text-meta text-sidebar-text-muted">{title}</h2>
      <ul className="px-2">{children}</ul>
    </section>
  )
}

function SidebarItem(props: { name: string; unread: number; selected: boolean; icon: ReactNode }) {
  return (
    <li>
      <a
        href="#"
        aria-current={props.selected ? 'page' : undefined}
        className={cn(
          'flex h-8 items-center gap-2 rounded-sm px-3 transition-colors duration-normal ease-standard',
          'hover:bg-sidebar-hover focus-visible:outline-2 focus-visible:outline-sidebar-focus',
          // 選択中は左に 3px の目印（暗い地ではバッジの色、明るい地ではアクセント）。--color-* は :root で解決済みなので案の切り替えが効かない。--rc-* を直接読む
          props.selected && 'bg-sidebar-selected shadow-[inset_3px_0_0_var(--rc-sidebar-focus)]',
          props.unread > 0 && 'font-bold',
        )}
      >
        <span className="text-sidebar-text-muted">{props.icon}</span>
        <span className="flex-1 truncate">{props.name}</span>
        {props.unread > 0 && (
          <span className="rounded-sm bg-sidebar-badge px-1.5 text-meta font-bold text-sidebar-badge-text">
            {props.unread}
          </span>
        )}
      </a>
    </li>
  )
}

function Message(props: {
  who: string
  time: string
  body: string
  reaction: string | null
  continued?: boolean
  hovered: boolean
}) {
  return (
    <li
      tabIndex={0}
      className={cn(
        'group relative flex gap-3 px-4 transition-colors duration-normal ease-standard hover:bg-hover hover:shadow-[inset_2px_0_0_var(--rc-accent)] focus-within:bg-hover focus-within:shadow-[inset_2px_0_0_var(--rc-accent)]',
        props.continued ? 'py-1' : 'pt-2 pb-1',
        props.hovered && 'bg-hover shadow-[inset_2px_0_0_var(--rc-accent)]',
      )}
    >
      {props.continued ? (
        <span className="w-10 shrink-0" />
      ) : (
        <span className="grid size-10 shrink-0 place-items-center rounded-sm bg-surface font-bold text-text-muted">
          {props.who[0]}
        </span>
      )}
      <div className="min-w-0">
        {!props.continued && (
          <p className="flex items-baseline gap-2">
            <span className="text-name">{props.who}</span>
            <time className="text-meta text-text-muted">{props.time}</time>
          </p>
        )}
        <p>{props.body}</p>
        {props.reaction && (
          <span className="mt-1 inline-block rounded-full border border-border bg-surface px-2 text-meta">
            {props.reaction}
          </span>
        )}
      </div>
      <Toolbar visible={props.hovered} />
    </li>
  )
}

function Toolbar({ visible }: { visible: boolean }) {
  const actions = [
    { label: 'リアクション', icon: SmilePlus },
    { label: 'スレッドで返信', icon: MessageSquare },
    { label: '編集', icon: Pencil },
    { label: '削除', icon: Trash2 },
  ]
  return (
    <div
      className={cn(
        'absolute -top-3 right-4 flex rounded-lg border border-border bg-bg p-0.5 shadow-menu',
        'opacity-0 transition-opacity duration-normal ease-standard group-hover:opacity-100 group-focus-within:opacity-100',
        visible && 'opacity-100',
      )}
    >
      {actions.map(({ label, icon: Icon }) => (
        <Tooltip key={label}>
          <TooltipTrigger render={<Button variant="ghost" size="icon" className="rounded-sm" aria-label={label} />}>
            <Icon className="size-4" />
          </TooltipTrigger>
          <TooltipContent>{label}</TooltipContent>
        </Tooltip>
      ))}
    </div>
  )
}

function Composer() {
  return (
    <div className="p-4 pt-0">
      <div className="flex items-end gap-2 rounded-lg border border-border bg-bg p-2 focus-within:outline-2 focus-within:outline-accent">
        <Button variant="ghost" size="icon" className="rounded-sm" aria-label="ファイルを添付">
          <Paperclip className="size-5" />
        </Button>
        <textarea
          rows={1}
          placeholder="#設計の相談 へのメッセージ"
          className="min-h-8 flex-1 resize-none py-1 outline-none placeholder:text-text-muted"
        />
        <Button size="icon" className="rounded-sm" aria-label="送信">
          <SendHorizontal className="size-5" />
        </Button>
      </div>
    </div>
  )
}
