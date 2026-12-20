import type { CSSProperties } from 'react'
import { rgbaOf } from './contrast'
import { fontStacks, patternCss, type Look, type Texture, type TextureName, type Tokens } from './looks'
import crumple from './textures/crumple.webp'
import kraft from './textures/kraft.webp'
import linen from './textures/linen.webp'
import paper from './textures/paper.webp'
import tweed from './textures/tweed.webp'

export type { Look }

// 作風（looks.ts）を見本の要素の style に直す（Issue #102・#104）。
// 色は --rc-* を上書きする（@theme inline なので、bg-bg などはその場で var(--rc-bg) を読む）。
// 形・書体は --look-* で渡し、RichPreview の rounded-[var(--look-item-r,8px)] などが読む（無いときは #100 の値）

const textureUrl: Record<TextureName, string> = { paper, crumple, kraft, linen, tweed }

const kebab = (k: string) => k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())

const avatarRadius = { circle: '9999px', square: '3px', squircle: '32%' } as const

export function lookRootStyle(l: Look): Record<string, string> {
  const t = l.tokens
  const vars: Record<string, string> = {}
  for (const [k, v] of Object.entries(t) as [keyof Tokens, Tokens[keyof Tokens]][]) {
    if (k === 'avatars' || k === 'avatarText' || v === undefined) continue
    vars[`--rc-${kebab(k)}`] = v as string
  }
  vars['--rc-on-accent'] = t.onBrand
  t.avatars?.forEach((a, i) => (vars[`--rc-avatar-${i + 1}`] = a))
  if (t.avatarText) vars['--rc-avatar-text'] = t.avatarText
  const s = l.shape
  vars['--look-panel-r'] = `${s.panelRadius}px`
  vars['--look-item-r'] = s.itemRadius >= 999 ? '9999px' : `${s.itemRadius}px`
  vars['--look-tile-r'] = `${Math.min(Math.max(s.itemRadius, s.panelRadius / 2), 14)}px`
  vars['--look-avatar-r'] = avatarRadius[s.avatar]
  vars['--look-head-font'] = fontStacks[l.headFont]
  vars['--look-head-weight'] = String(l.headWeight ?? 700)
  vars.fontFamily = fontStacks[l.font]
  return vars
}

// 白黒の実写を地の色に掛け合わせる（multiply）。最も暗い所は looks.ts の textureMin
function textureLayer(t: Texture): string {
  return `url("${textureUrl[t.name]}") 0 0 / ${t.size}px ${t.size}px`
}

// 背景の層と、層ごとの重ね方（実写の質感だけ multiply。光や線は普通に重ねる）
type Layer = [css: string, blend: 'normal' | 'multiply']
function backgroundOf(layers: Layer[], ground: string): CSSProperties {
  // 1 つの層に複数の画像（格子の縦と横など）が入るので、重ね方は画像の数だけ並べる
  const blends = layers.flatMap(([css, blend]) => css.split(/,(?![^(]*\))/).map(() => blend))
  return {
    background: [...layers.map(([css]) => css), ground].join(', '),
    backgroundBlendMode: blends.length ? blends.join(', ') : undefined,
  }
}

// 外枠（ワークスペースの列とサイドバーの地）。シェーダーがあるときは地の色だけ置き、絵は LookShader が描く
export function lookFrameStyle(l: Look): CSSProperties {
  const t = l.tokens
  const layers: Layer[] = []
  if (l.sidebarPattern) layers.push([patternCss(l.sidebarPattern), 'normal'])
  if (l.sidebarTexture) layers.push([textureLayer(l.sidebarTexture), 'multiply'])
  const g = l.shape.gap
  return {
    ...backgroundOf(layers, t.sidebar),
    padding: `${g}px ${g}px ${g}px 0`,
    position: 'relative',
    isolation: 'isolate',
  }
}

export function lookMainStyle(l: Look): CSSProperties {
  const s = l.shape
  const layers: Layer[] = []
  if (l.marginLine) {
    const c = rgbaOf(l.marginLine.ink, l.marginLine.alpha)
    layers.push([`linear-gradient(90deg, transparent 10px, ${c} 10px 11.5px, transparent 11.5px)`, 'normal'])
  }
  if (l.mainPattern) layers.push([patternCss(l.mainPattern), 'normal'])
  // 光は上端だけ（調査: 光は面積の 1/3 以下・端に置く）
  if (l.light) layers.push([`radial-gradient(120% 60% at 30% -10%, ${l.light}, transparent 70%)`, 'normal'])
  if (l.mainTexture) layers.push([textureLayer(l.mainTexture), 'multiply'])
  const ground = l.glass ? rgbaOf(l.glass.veil, l.glass.alpha) : l.tokens.bg
  return {
    ...backgroundOf(layers, ground),
    borderRadius: `${s.panelRadius}px`,
    boxShadow: s.panelShadow ?? 'none',
    border: s.panelBorder,
    backdropFilter: l.glass ? 'blur(20px) saturate(1.4)' : undefined,
    position: 'relative',
    zIndex: 1,
  }
}

// 入力欄のカード。本文の面と同じ枠・影で、角丸は少し小さく
export function lookCardStyle(l: Look): CSSProperties {
  const s = l.shape
  return {
    borderRadius: `${Math.min(s.panelRadius, 14)}px`,
    boxShadow: s.panelShadow ?? 'none',
    border: s.panelBorder,
  }
}
