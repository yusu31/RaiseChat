import { lazy, Suspense } from 'react'

// 作風 12h のサイドバーの地: ブラウン管のような細かいディザ（@paper-design/shaders-react・Apache-2.0。Issue #108）。
// 動かさない（speed 0）ので描くのは 1 回だけ。最初の表示を待たせないよう、部品は遅れて読み込む。
// WebGL2 が無い環境（古い端末・テストの jsdom）では何も描かず、地の色（--rc-sidebar）のまま
const Dithering = lazy(() => import('@paper-design/shaders-react').then((m) => ({ default: m.Dithering })))

function canUseWebGl(): boolean {
  if (typeof WebGL2RenderingContext === 'undefined') return false
  try {
    return document.createElement('canvas').getContext('webgl2') !== null
  } catch {
    return false
  }
}

function SidebarDither() {
  if (!canUseWebGl()) return null
  // 色は theme.css のトークンから読む（コードに直書きしない）
  const css = getComputedStyle(document.documentElement)
  const token = (name: string) => css.getPropertyValue(name).trim()
  return (
    <Suspense fallback={null}>
      <Dithering
        aria-hidden
        className="dither"
        colorBack={token('--rc-sidebar')}
        colorFront={token('--rc-sidebar-dither')}
        shape="wave"
        type="2x2"
        size={2}
        speed={0}
      />
    </Suspense>
  )
}

export default SidebarDither
