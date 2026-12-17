import Markdown, { type Components } from 'react-markdown'
import remarkBreaks from 'remark-breaks'
import remarkGfm from 'remark-gfm'

type Node = { type: string; tagName?: string; value?: string; properties?: object; children?: Node[] }

const MENTION = /((?<![A-Za-z0-9_])@[A-Za-z0-9_]{3,20}(?![A-Za-z0-9_]))/

/** メンションになった @ID だけを囲む。コードとリンクの中は変えない */
function highlight(mentioned: Set<string>) {
  const walk = (node: Node) => {
    if (!node.children || ['code', 'pre', 'a'].includes(node.tagName ?? '')) return
    node.children = node.children.flatMap((child) => {
      if (child.type !== 'text') {
        walk(child)
        return [child]
      }
      return (child.value ?? '').split(MENTION).map((part, index) => {
        const text = { type: 'text', value: part }
        return index % 2 === 1 && mentioned.has(part.slice(1).toLowerCase())
          ? { type: 'element', tagName: 'span', properties: { className: ['at'] }, children: [text] }
          : text
      })
    })
  }
  return () => walk
}

// 危ないリンク先は react-markdown が空にする。空のままだと今の画面が別タブで開くので、文字だけにする
const link = (href: string | undefined, text: React.ReactNode) =>
  href ? (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {text}
    </a>
  ) : (
    text
  )

// 本文の画像は外のサーバーへ読みに行くので、表示せずリンクにする（画像は添付で送る）
const components: Components = {
  a: ({ href, children }) => link(href, children),
  img: ({ src, alt }) => link(typeof src === 'string' ? src : undefined, alt || src),
}

// 全体がリンクになっている場所（検索の結果）では、中のリンクを文字にする
const textOnly: Components = {
  a: ({ children }) => children,
  img: ({ src, alt }) => alt || (typeof src === 'string' ? src : ''),
}

/** 本文のマークダウン（F-12）。HTML は解釈せず文字のまま出る（react-markdown の既定） */
function MessageBody({ body, mentions, noLinks }: { body: string; mentions: string[]; noLinks?: boolean }) {
  const mentioned = new Set(mentions.map((id) => id.toLowerCase()))

  return (
    <div className="body">
      <Markdown remarkPlugins={[remarkGfm, remarkBreaks]} rehypePlugins={[highlight(mentioned)]} components={noLinks ? textOnly : components}>
        {body}
      </Markdown>
    </div>
  )
}

export default MessageBody
