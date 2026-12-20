import {
  Dithering,
  DotGrid,
  GodRays,
  GrainGradient,
  MeshGradient,
  PaperTexture,
  StaticMeshGradient,
  Warp,
  Waves,
} from '@paper-design/shaders-react'
import type { ComponentType } from 'react'
import type { ShaderSpec } from './looks'

// 作風のシェーダー（@paper-design/shaders-react・Apache-2.0。Issue #104）。外枠（ワークスペースの列とサイドバー）の後ろに敷く。
// props は looks.ts の値をそのまま渡す（テストも同じ値から色を拾う）。動きを減らす設定のときは止める
const components: Record<ShaderSpec['kind'], ComponentType<Record<string, unknown>>> = {
  paper: PaperTexture as ComponentType<Record<string, unknown>>,
  grain: GrainGradient as ComponentType<Record<string, unknown>>,
  mesh: MeshGradient as ComponentType<Record<string, unknown>>,
  staticMesh: StaticMeshGradient as ComponentType<Record<string, unknown>>,
  dither: Dithering as ComponentType<Record<string, unknown>>,
  dotGrid: DotGrid as ComponentType<Record<string, unknown>>,
  warp: Warp as ComponentType<Record<string, unknown>>,
  waves: Waves as ComponentType<Record<string, unknown>>,
  godRays: GodRays as ComponentType<Record<string, unknown>>,
}

const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

export function LookShader({ spec }: { spec: ShaderSpec }) {
  const Shader = components[spec.kind]
  const props = reduceMotion ? { ...spec.props, speed: 0 } : spec.props
  return <Shader {...props} aria-hidden className="pointer-events-none absolute inset-0 -z-0" style={{ width: '100%', height: '100%' }} />
}
