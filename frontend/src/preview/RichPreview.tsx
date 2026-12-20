import {
  AtSign,
  Bold,
  ChevronDown,
  Code,
  FileText,
  Hash,
  Italic,
  Link,
  List,
  MessageSquare,
  Paperclip,
  Pencil,
  Plus,
  Search,
  SendHorizontal,
  SmilePlus,
  SquarePen,
  Trash2,
  UserPlus,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import type { Accent } from './accent'
import { ChatsCircle, Sparkle, UsersThree } from '@phosphor-icons/react'
import { lookFrameStyle, lookMainStyle, lookRootStyle, lookCardStyle, type Look } from './lookStyle'
import { LookShader } from './LookShader'
import './fonts'

// 見出しの書体と太さ（作風で変える。無いときは今の見本の値）
const head = { fontFamily: 'var(--look-head-font, inherit)', fontWeight: 'var(--look-head-weight, 700)' } as const

// 部品を足した見本（Issue #100）。調査の上位の差（面の段差・角丸・アバター・サイドバーの質感・空の状態の絵）を入れる。
// 入れるのは要件にある物だけ（アバター F-03・複数のワークスペース・メンション・リアクション・スレッド・添付・編集済み・招待）。
// オンライン表示・チャンネルのトピックは要件に無いので入れない。データは Preview.tsx と同じ人・同じ会話

// 人ごとのアバターの地（theme.css の --rc-avatar-1〜6）。名前で固定する
const avatarBg: Record<string, string> = {
  佐藤: 'bg-[var(--rc-avatar-5)]',
  鈴木: 'bg-[var(--rc-avatar-3)]',
  田中: 'bg-[var(--rc-avatar-1)]',
  自分: 'bg-[var(--rc-avatar-6)]',
}

function Avatar({ name, size = 'md', ring }: { name: string; size?: 'sm' | 'md'; ring?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'grid shrink-0 place-items-center rounded-[var(--look-avatar-r,9999px)] font-bold',
        size === 'md' ? 'size-9 text-name' : 'size-6 text-meta',
        avatarBg[name] ?? 'bg-surface',
        ring && 'ring-2 ring-bg',
      )}
      // 文字の色は作風ごとに変わる（暗い作風はアバターも暗い）。既定は本文の色
      style={{ color: 'var(--rc-avatar-text, var(--rc-text))' }}
    >
      {name[0]}
    </span>
  )
}

// 空の状態では、作ったばかりの「新しい企画」を開いている
const channelsFor = (empty: boolean) => [
  { name: '全体', unread: 0, selected: false },
  { name: '設計の相談', unread: 0, selected: !empty },
  { name: '雑談', unread: 3, selected: false },
  { name: 'お知らせ', unread: 0, selected: false },
  ...(empty ? [{ name: '新しい企画', unread: 0, selected: true }] : []),
]
const dms = [
  { name: '鈴木', unread: 1 },
  { name: '田中', unread: 0 },
]

// look（?look=01〜20。Issue #102）があれば、色・模様・形・書体をその作風にする。無ければ #100 の見本のまま
export function RichPreview({
  accent,
  pinHover,
  empty,
  look,
}: {
  accent: Accent
  pinHover: boolean
  empty: boolean
  look?: Look
}) {
  return (
    <TooltipProvider>
      {/* 外枠はサイドバーの色（上を少し明るくしたグラデーション）。本文は角丸の面として一段浮かせる（Slack 2023 の段差） */}
      <div
        data-accent={accent}
        data-look={look?.id}
        className="flex h-dvh bg-[linear-gradient(180deg,var(--rc-sidebar-top),var(--rc-sidebar)_45%)] py-2 pr-2 text-body text-sidebar-text"
        style={look && { ...lookRootStyle(look), ...lookFrameStyle(look) }}
      >
        {look?.shader && <LookShader spec={look.shader} />}
        <Rail />
        <Sidebar empty={empty} />
        <main
          className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl bg-bg text-text shadow-panel"
          style={look && lookMainStyle(look)}
        >
          <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-5">
            <Hash className="size-5 text-text-muted" aria-hidden />
            <h1 className="text-title" style={head}>{empty ? '新しい企画' : '設計の相談'}</h1>
            <ChevronDown className="size-4 text-text-muted" aria-hidden />
            <span className="ml-auto flex items-center gap-2 rounded-lg border border-border px-2 py-1 text-meta text-text-muted">
              <span className="flex -space-x-1.5">
                {(empty ? ['自分'] : ['佐藤', '鈴木', '田中']).map((n) => (
                  <Avatar key={n} name={n} size="sm" ring />
                ))}
              </span>
              {empty ? 1 : 3}
            </span>
          </header>
          {empty ? <EmptyChannel look={look} /> : <Messages pinHover={pinHover} />}
          <Composer channel={empty ? '新しい企画' : '設計の相談'} look={look} />
        </main>
      </div>
    </TooltipProvider>
  )
}

// 左端の列: 所属するワークスペース（F-04）。今いる所はブランドの面、他は淡い面
function Rail() {
  return (
    <nav aria-label="ワークスペース" className="relative flex w-16 shrink-0 flex-col items-center gap-3 pt-1">
      <span className="relative grid size-10 place-items-center rounded-[var(--look-tile-r,12px)] bg-brand text-meta font-bold text-on-brand shadow-[inset_0_1px_0_rgba(255,255,255,0.3),var(--shadow-menu)]">
        RT
        <span className="absolute -left-3 h-6 w-1 rounded-r-full bg-sidebar-text" aria-hidden />
      </span>
      <span className="grid size-10 place-items-center rounded-[var(--look-tile-r,12px)] bg-sidebar-hover text-meta font-bold text-sidebar-text-muted">
        勉
      </span>
      <span className="grid size-10 place-items-center rounded-[var(--look-tile-r,12px)] border border-dashed border-sidebar-text-muted/50 text-sidebar-text-muted">
        <Plus className="size-5" aria-hidden />
      </span>
      <span className="mt-auto mb-1">
        <Avatar name="自分" />
      </span>
    </nav>
  )
}

function Sidebar({ empty }: { empty: boolean }) {
  return (
    <nav className="relative flex w-60 shrink-0 flex-col gap-3 pr-2 text-sidebar text-sidebar-text">
      <div className="flex h-10 items-center gap-1 px-2">
        <span className="text-title" style={head}>RaiseTech 特級</span>
        <ChevronDown className="size-4 text-sidebar-text-muted" aria-hidden />
        <span className="ml-auto grid size-8 place-items-center rounded-[var(--look-item-r,8px)] bg-sidebar-hover">
          <SquarePen className="size-4" aria-hidden />
        </span>
      </div>
      <div className="mx-2 flex h-8 items-center gap-2 rounded-[var(--look-item-r,8px)] bg-sidebar-hover px-3 text-sidebar-text-muted">
        <Search className="size-4" aria-hidden />
        検索
      </div>
      <Section title="チャンネル">
        {channelsFor(empty).map((c) => (
          <SidebarItem key={c.name} icon={<Hash className="size-4" aria-hidden />} {...c} />
        ))}
      </Section>
      <Section title="ダイレクトメッセージ">
        {dms.map((d) => (
          <SidebarItem key={d.name} icon={<Avatar name={d.name} size="sm" />} selected={false} {...d} />
        ))}
      </Section>
    </nav>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="flex items-center gap-1 px-3 pb-1 text-meta font-bold text-sidebar-text-muted">
        <ChevronDown className="size-3.5" aria-hidden />
        {title}
      </h2>
      <ul>{children}</ul>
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
          'flex h-8 items-center gap-2 rounded-[var(--look-item-r,8px)] px-3 transition-colors duration-normal ease-standard',
          'hover:bg-sidebar-hover focus-visible:outline-2 focus-visible:outline-sidebar-focus',
          props.selected && 'bg-sidebar-selected shadow-[inset_3px_0_0_var(--rc-sidebar-focus)]',
          props.unread > 0 && 'font-bold',
        )}
      >
        <span className="grid w-6 place-items-center text-sidebar-text-muted">{props.icon}</span>
        <span className="flex-1 truncate">{props.name}</span>
        {props.unread > 0 && (
          <span className="min-w-5 rounded-full bg-sidebar-badge px-1.5 text-center text-meta font-bold text-sidebar-badge-text">
            {props.unread}
          </span>
        )}
      </a>
    </li>
  )
}

function Messages({ pinHover }: { pinHover: boolean }) {
  return (
    <ol className="flex-1 overflow-y-auto py-3">
      <li className="my-2 flex items-center gap-3 px-5" aria-hidden>
        <span className="h-px flex-1 bg-border" />
        <span className="rounded-full border border-border bg-bg px-3 py-0.5 text-meta font-bold text-text-muted">
          12月18日（木）
        </span>
        <span className="h-px flex-1 bg-border" />
      </li>
      <Message who="佐藤" time="10:02">
        ログイン画面の文言、これで大丈夫そうですか？
        <Attachment />
      </Message>
      <Message who="鈴木" time="10:05" hovered={pinHover}>
        大丈夫です。エラーのときの文だけ、もう少し短くしたいです。
        <Reactions />
      </Message>
      <Message who="鈴木" time="10:05" continued edited>
        「ID かパスワードが違います」くらいで。
      </Message>
      <Message who="田中" time="10:11">
        <Mention name="佐藤" /> 了解です。夕方までに直して PR を出します。
        <ThreadSummary />
      </Message>
    </ol>
  )
}

function Message(props: {
  who: string
  time: string
  children: ReactNode
  continued?: boolean
  edited?: boolean
  hovered?: boolean
}) {
  return (
    <li
      tabIndex={0}
      className={cn(
        'group relative flex gap-3 px-5 transition-colors duration-normal ease-standard hover:bg-hover focus-within:bg-hover',
        props.continued ? 'py-1' : 'pt-2.5 pb-1.5',
        props.hovered && 'bg-hover',
      )}
    >
      {props.continued ? <span className="w-9 shrink-0" /> : <Avatar name={props.who} />}
      <div className="min-w-0">
        {!props.continued && (
          <p className="flex items-baseline gap-2">
            <span className="text-name">{props.who}</span>
            <time className="text-meta text-text-muted">{props.time}</time>
          </p>
        )}
        <div>
          {props.children}
          {props.edited && <span className="ml-1 text-meta text-text-muted">（編集済み）</span>}
        </div>
      </div>
      <Toolbar visible={props.hovered ?? false} />
    </li>
  )
}

// 自分へのメンションでない名前は、文字用の色（accent）を薄いブランドの地に載せる
function Mention({ name }: { name: string }) {
  return (
    <span className="rounded-sm bg-[color-mix(in_srgb,var(--rc-brand)_16%,var(--rc-bg))] px-1 font-bold text-accent">
      @{name}
    </span>
  )
}

function Attachment() {
  return (
    <div className="mt-2 flex w-72 items-center gap-3 rounded-[var(--look-item-r,8px)] border border-border bg-bg p-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
      <span className="grid size-10 place-items-center rounded-lg bg-[color-mix(in_srgb,var(--rc-brand)_18%,var(--rc-bg))] text-accent">
        <FileText className="size-5" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block truncate font-bold">ログイン画面_文言案.pdf</span>
        <span className="block text-meta text-text-muted">PDF・128 KB</span>
      </span>
    </div>
  )
}

// 自分が押したリアクションは、ブランドの地と縁で示す（数字と絵文字で読むので、色だけに頼らない）
function Reactions() {
  return (
    <div className="mt-1.5 flex gap-1.5">
      <span className="flex items-center gap-1 rounded-full border border-brand bg-[color-mix(in_srgb,var(--rc-brand)_14%,var(--rc-bg))] px-2 py-0.5 text-meta font-bold">
        👍 <span>2</span>
      </span>
      <span className="flex items-center gap-1 rounded-full border border-border bg-surface px-2 py-0.5 text-meta">
        🙏 <span>1</span>
      </span>
      <span className="grid size-6 place-items-center rounded-full border border-border text-text-muted">
        <SmilePlus className="size-3.5" aria-hidden />
      </span>
    </div>
  )
}

function ThreadSummary() {
  return (
    <a href="#" className="mt-1.5 flex w-fit items-center gap-2 rounded-lg px-1 py-0.5 text-meta hover:bg-surface">
      <span className="flex -space-x-1">
        <Avatar name="佐藤" size="sm" ring />
        <Avatar name="鈴木" size="sm" ring />
      </span>
      <span className="font-bold text-accent">2 件の返信</span>
      <span className="text-text-muted">最後の返信 10:20</span>
    </a>
  )
}

// 空の状態（SAP Fiori の指針: 主役の絵 1 つ＋見出し 1 行＋説明 3 行以内＋次の操作）
function EmptyChannel({ look }: { look?: Look }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 text-center">
      {look ? <LookEmptyArt look={look} /> : <EmptyArt />}
      <h2 className="text-title" style={head}>#新しい企画 の最初の会話を始めましょう</h2>
      <p className="max-w-md text-text-muted">
        このチャンネルにはまだメッセージがありません。メンバーを招待するか、下の欄から最初のメッセージを送ってください。
      </p>
      <Button className="mt-1 gap-2 rounded-lg px-4">
        <UserPlus className="size-4" aria-hidden />
        メンバーを招待
      </Button>
    </div>
  )
}

// 自作の絵（素材のダウンロードはしない）。吹き出し 2 つと飾り。色は案のブランド色から作る
function EmptyArt() {
  return (
    <svg width="220" height="150" viewBox="0 0 220 150" aria-hidden className="mb-2">
      <ellipse cx="110" cy="132" rx="80" ry="10" fill="color-mix(in srgb, var(--rc-brand) 12%, var(--rc-bg))" />
      <circle cx="110" cy="70" r="62" fill="color-mix(in srgb, var(--rc-brand) 10%, var(--rc-bg))" />
      <g transform="rotate(-6 80 60)">
        <rect x="34" y="30" width="96" height="58" rx="16" fill="var(--rc-bg)" stroke="var(--rc-border)" strokeWidth="2" />
        <path d="M54 88 l-6 16 l20 -16z" fill="var(--rc-bg)" stroke="var(--rc-border)" strokeWidth="2" strokeLinejoin="round" />
        <rect x="34" y="86" width="40" height="4" fill="var(--rc-bg)" />
        <rect x="50" y="48" width="56" height="7" rx="3.5" fill="color-mix(in srgb, var(--rc-brand) 55%, var(--rc-bg))" />
        <rect x="50" y="63" width="36" height="7" rx="3.5" fill="var(--rc-border)" />
      </g>
      <g transform="rotate(5 150 80)">
        <rect x="104" y="62" width="84" height="50" rx="16" fill="var(--rc-brand)" />
        <path d="M168 110 l8 14 l-22 -14z" fill="var(--rc-brand)" strokeLinejoin="round" />
        <circle cx="128" cy="87" r="5" fill="var(--rc-on-brand)" opacity="0.8" />
        <circle cx="146" cy="87" r="5" fill="var(--rc-on-brand)" opacity="0.6" />
        <circle cx="164" cy="87" r="5" fill="var(--rc-on-brand)" opacity="0.4" />
      </g>
      <path d="M182 26 l3 8 l8 3 l-8 3 l-3 8 l-3 -8 l-8 -3 l8 -3z" fill="var(--rc-brand)" />
      <path d="M30 104 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2z" fill="color-mix(in srgb, var(--rc-brand) 60%, var(--rc-bg))" />
    </svg>
  )
}

// 作風の空の状態の絵: Phosphor のアイコン（MIT）を作風の太さ（細線・2 色・塗りなど）で組む。色は面用のブランド色
function LookEmptyArt({ look }: { look: Look }) {
  const w = look.icon
  return (
    <div aria-hidden className="relative mb-2 grid size-40 place-items-center">
      <span className="absolute inset-2 rounded-full bg-[color-mix(in_srgb,var(--rc-brand)_10%,var(--rc-bg))]" />
      <span className="absolute inset-8 rounded-full border border-[color-mix(in_srgb,var(--rc-brand)_25%,var(--rc-bg))]" />
      <ChatsCircle weight={w} size={84} className="relative text-brand" />
      <Sparkle weight={w} size={26} className="absolute top-3 right-4 text-brand" />
      <span className="absolute bottom-3 left-2 grid size-11 place-items-center rounded-full bg-bg shadow-menu">
        <UsersThree weight={w} size={24} className="text-accent" />
      </span>
    </div>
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
        'absolute -top-4 right-5 flex rounded-lg border border-border bg-bg p-0.5 shadow-menu',
        'opacity-0 transition-opacity duration-normal ease-standard group-hover:opacity-100 group-focus-within:opacity-100',
        visible && 'opacity-100',
      )}
    >
      {actions.map(({ label, icon: Icon }) => (
        <Tooltip key={label}>
          <TooltipTrigger render={<Button variant="ghost" size="icon" className="rounded-md" aria-label={label} />}>
            <Icon className="size-4" />
          </TooltipTrigger>
          <TooltipContent>{label}</TooltipContent>
        </Tooltip>
      ))}
    </div>
  )
}

// 入力欄は一段浮いたカード。上に書式（マークダウン F-12）、下に添付・メンション・送信
function Composer({ channel, look }: { channel: string; look?: Look }) {
  const format = [
    { label: '太字', icon: Bold },
    { label: '斜体', icon: Italic },
    { label: 'コード', icon: Code },
    { label: 'リンク', icon: Link },
    { label: '箇条書き', icon: List },
  ]
  return (
    <div className="px-5 pb-5">
      <div
        className="rounded-xl border border-border bg-bg shadow-panel focus-within:outline-2 focus-within:outline-accent"
        style={look && lookCardStyle(look)}
      >
        <div className="flex gap-0.5 border-b border-border px-2 py-1 text-text-muted">
          {format.map(({ label, icon: Icon }) => (
            <span key={label} className="grid size-7 place-items-center rounded-md" title={label}>
              <Icon className="size-4" aria-hidden />
            </span>
          ))}
        </div>
        <textarea
          rows={2}
          placeholder={`#${channel} へのメッセージ`}
          className="block w-full resize-none px-3 pt-2 outline-none placeholder:text-text-muted"
        />
        <div className="flex items-center gap-0.5 px-2 pb-2 text-text-muted">
          <Button variant="ghost" size="icon" className="rounded-md" aria-label="ファイルを添付">
            <Paperclip className="size-4" />
          </Button>
          <Button variant="ghost" size="icon" className="rounded-md" aria-label="メンション">
            <AtSign className="size-4" />
          </Button>
          <Button size="icon" className="ml-auto rounded-lg" aria-label="送信">
            <SendHorizontal className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}
