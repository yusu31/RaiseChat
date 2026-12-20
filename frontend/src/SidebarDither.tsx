import type { DitheringProps } from '@paper-design/shaders-react'
import { lazy, Suspense, useState, type ReactNode } from 'react'

// 作風 12h のサイドバーの地: ブラウン管のような細かいディザ（@paper-design/shaders-react・Apache-2.0。Issue #108）。
// 動かさない（speed 0）ので描くのは 1 回だけ。最初の表示を待たせないよう、部品は遅れて読み込む。
// WebGL2 が無い環境（古い端末・テストの jsdom）では何も描かず、地の色（--rc-sidebar）のまま
// 塊の取得に失敗したら（オフライン・公開し直した後の古い塊）、例外にせず何も描かない部品にする。
// Suspense は読み込み中しか受け止めないので、ここで受けないと飾りの失敗で画面全体が消える
const Nothing: (props: DitheringProps) => ReactNode = () => null
// テストから読み込みの失敗を確かめるため export する
export const loadDithering = () =>
  import('@paper-design/shaders-react').then(
    (m) => ({ default: m.Dithering as (props: DitheringProps) => ReactNode }),
    () => ({ default: Nothing }),
  )
const Dithering = lazy(loadDithering)

// 判定はページで 1 回だけ。判定に使った文脈はすぐ解放する（ブラウザの文脈の数には上限があり、
// 超えると古い物から消える。Frame の再描画のたびに作ると、ディザ本体の文脈が消されうる）
let webGl: boolean | undefined
function canUseWebGl(): boolean {
  if (webGl !== undefined) return webGl
  webGl = false
  if (typeof WebGL2RenderingContext === 'undefined') return webGl
  try {
    const context = document.createElement('canvas').getContext('webgl2')
    webGl = context !== null
    context?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch {
    webGl = false
  }
  return webGl
}

type Colors = { back: string; front: string }

// 色は theme.css のトークンから、最初の描画のときに 1 回だけ読む（コードに直書きしない）
function readColors(): Colors | undefined {
  if (!canUseWebGl()) return undefined
  const css = getComputedStyle(document.documentElement)
  return { back: css.getPropertyValue('--rc-sidebar').trim(), front: css.getPropertyValue('--rc-sidebar-dither').trim() }
}

function SidebarDither() {
  const [colors] = useState(readColors)
  if (!colors) return null
  return (
    <Suspense fallback={null}>
      <Dithering
        aria-hidden
        className="dither"
        colorBack={colors.back}
        colorFront={colors.front}
        shape="wave"
        type="2x2"
        size={2}
        speed={0}
      />
    </Suspense>
  )
}

export default SidebarDither
