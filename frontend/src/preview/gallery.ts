// 作風の見本帳（design-looks.html）を組み立てる。Issue #102。値と数字は looks.ts から読む（手で書き写さない）
import { checkLook, looks, type Look } from './looks'

const kindName: Record<string, string> = {
  dots: '点', grid: '方眼', blueprint: '図面の方眼', stripes: '斜めの縞', checker: '市松', seigaiha: '青海波',
  asanoha: '麻の葉', washi: '和紙の繊維', scan: '走査線', topo: '等高線', stars: '星', halftone: '網点',
  linen: '麻布の織り目', squiggle: '波線と丸',
}
const fontName = { sans: 'ゴシック', serif: '明朝', mono: '等幅', kyokasho: '教科書体' }

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

function traits(l: Look): string {
  const pats = [l.sidebarPattern, l.mainPattern].filter((p) => p).map((p) => kindName[p!.kind])
  const extra = [l.frameBg && 'グラデーション', l.glass && 'すりガラス', l.marginLine && '余白線'].filter(Boolean)
  const shape = `角丸 ${l.shape.panelRadius}px・アバター${{ circle: '丸', square: '四角', squircle: '角丸の四角' }[l.shape.avatar]}`
  const font = `本文 ${fontName[l.font ?? 'sans']}${l.headFont ? `・見出し ${fontName[l.headFont]}` : ''}`
  return [[...pats, ...extra].join('・') || '模様なし', shape, font].join(' ／ ')
}

function wcag(l: Look): string {
  const checks = checkLook(l)
  const text = Math.min(...checks.filter((c) => c.min === 4.5).map((c) => c.ratio))
  const part = Math.min(...checks.filter((c) => c.min === 3).map((c) => c.ratio))
  const mark = (v: number, min: number) => `<span class="${v >= min ? 'ok' : 'ng'}">${v.toFixed(1)}</span>`
  return `文字 ${mark(text, 4.5)}・部品 ${mark(part, 3)}（基準 4.5・3）`
}

function render(state: string) {
  const q = state === 'empty' ? '&empty=1' : '&hover=1'
  document.getElementById('grid')!.innerHTML = looks
    .map((l) => {
      const t = l.tokens
      const src = `design-preview.html?look=${l.id}${q}`
      const chips = [t.sidebar, t.bg, t.brand, t.accent, t.sidebarBadge]
        .map((c) => `<span style="background:${c}" title="${c}"></span>`)
        .join('')
      return `<article>
        <div class="cell"><iframe loading="lazy" src="${src}" title="${esc(l.name)}" tabindex="-1"></iframe><a href="${src}" target="_blank" rel="noopener" aria-label="${esc(l.id + ' ' + l.name)}を開く"></a></div>
        <div class="body">
          <div class="title"><span class="num">${l.id}</span>${esc(l.name)}</div>
          <div class="who">${esc(l.designer)}</div>
          <div class="chips">${chips}<em>サイドバー・地・ボタン・文字用・未読</em></div>
          <dl>
            <dt>ねらい</dt><dd>${esc(l.aim)}</dd>
            <dt>作り</dt><dd>${esc(traits(l))}</dd>
            <dt>WCAG</dt><dd>${wcag(l)}</dd>
            <dt>注意</dt><dd>${esc(l.caution)}</dd>
          </dl>
        </div>
      </article>`
    })
    .join('')
  fit()
}

// iframe（1280×800）を枠の幅に合わせて縮める
function fit() {
  document.querySelectorAll<HTMLElement>('.cell').forEach((cell) => {
    cell.style.setProperty('--k', String(cell.clientWidth / 1280))
  })
}

let state = 'hover'
document.querySelectorAll<HTMLButtonElement>('button[data-state]').forEach((b) =>
  b.addEventListener('click', () => {
    state = b.dataset.state!
    document.querySelectorAll('button[data-state]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)))
    render(state)
  }),
)
document.querySelectorAll<HTMLButtonElement>('button[data-s]').forEach((b) =>
  b.addEventListener('click', () => {
    document.documentElement.style.setProperty('--s', b.dataset.s!)
    document.querySelectorAll('button[data-s]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)))
    fit()
  }),
)
document.documentElement.style.setProperty('--s', '0.42')
window.addEventListener('resize', fit)
render(state)
