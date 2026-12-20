// 作風の見本帳（design-looks.html）を組み立てる。Issue #102。値と数字は looks.ts から読む（手で書き写さない）
import { checkLook, looks, terminalVariants, type FontKey, type Look, type ShaderKind, type TextureName } from './looks'

const shaderName: Record<ShaderKind, string> = {
  paper: '紙の繊維とよれ（GPU）', grain: '粒子つきのグラデーション（GPU）', mesh: '動くメッシュグラデーション（GPU）',
  staticMesh: '静止したメッシュグラデーション（GPU）', dither: 'ディザ（GPU）', dotGrid: '大きさと濃さに幅のある点（GPU）',
  warp: 'ゆがみ模様（GPU）', waves: '同じ色の濃淡の波（GPU）', godRays: '光の筋（GPU）',
}
const textureName: Record<TextureName, string> = { paper: '水彩紙', crumple: 'しわの紙', kraft: 'クラフト紙', linen: 'リネン', tweed: 'ツイード' }
const fontName: Record<FontKey, string> = {
  sans: 'Noto Sans JP', zenKaku: 'Zen Kaku Gothic New', zenMincho: 'Zen Old Mincho', shippori: 'しっぽり明朝', klee: 'Klee One',
  dot: 'DotGothic16', rounded: 'M PLUS Rounded 1c', plex: 'IBM Plex Mono', decol: 'Kaisei Decol',
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

function traits(l: Look): string {
  const parts = [
    l.shader && shaderName[l.shader.kind],
    l.sidebarTexture && `サイドバーに実写の${textureName[l.sidebarTexture.name]}`,
    l.mainTexture && `本文に実写の${textureName[l.mainTexture.name]}`,
    (l.mainPattern || l.sidebarPattern) && '方眼',
    l.light && '上端の光',
    l.glass && 'すりガラス',
  ].filter(Boolean)
  const shape = `角丸 ${l.shape.panelRadius}px・アバター${{ circle: '丸', square: '四角', squircle: '角丸の四角' }[l.shape.avatar]}`
  const font = `本文 ${fontName[l.font]}・見出し ${fontName[l.headFont]}`
  return [parts.join('・') || '何も敷かない', shape, font].join(' ／ ')
}

function wcag(l: Look): string {
  const checks = checkLook(l)
  const text = Math.min(...checks.filter((c) => c.min === 4.5).map((c) => c.ratio))
  const part = Math.min(...checks.filter((c) => c.min === 3).map((c) => c.ratio))
  const mark = (v: number, min: number) => `<span class="${v >= min ? 'ok' : 'ng'}">${v.toFixed(1)}</span>`
  return `文字 ${mark(text, 4.5)}・部品 ${mark(part, 3)}（基準 4.5・3）`
}

// ?set=12 で、作風 12 とその色違い 10 案（Issue #106）を並べる
const set12 = new URLSearchParams(location.search).get('set') === '12'
const shown = set12 ? [looks.find((l) => l.id === '12')!, ...terminalVariants] : looks
if (set12) {
  document.title = 'RaiseChat 作風 12 の色違い（開発サーバーだけ）'
  document.querySelector('h1')!.textContent = '作風 12「端末の燐光」の色違い（元の緑＋10 案）'
}

function render(state: string) {
  io.disconnect()
  const q = state === 'empty' ? '&empty=1' : '&hover=1'
  document.getElementById('grid')!.innerHTML = shown
    .map((l) => {
      const t = l.tokens
      const src = `design-preview.html?look=${l.id}${q}`
      const chips = [t.sidebar, t.bg, t.brand, t.accent, t.sidebarBadge]
        .map((c) => `<span style="background:${c}" title="${c}"></span>`)
        .join('')
      return `<article>
        <div class="cell"><iframe data-src="${src}" title="${esc(l.name)}" tabindex="-1"></iframe><a href="${src}" target="_blank" rel="noopener" aria-label="${esc(l.id + ' ' + l.name)}を開く"></a></div>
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
  document.querySelectorAll('iframe[data-src]').forEach((f) => io.observe(f))
}

// シェーダーは 1 枚ごとに WebGL を使う。ブラウザが同時に持てる数（16 前後）を超えないよう、見えている枠だけ読み込み、離れたら外す
const io = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      const f = e.target as HTMLIFrameElement
      const want = e.isIntersecting ? f.dataset.src! : 'about:blank'
      if (f.getAttribute('src') !== want) f.setAttribute('src', want)
    }
  },
  { rootMargin: '150px 0px' },
)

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
