import type { CSSProperties } from 'react'
import { rgbaOf } from './contrast'
import { fontStacks, patternCss, type Look, type Tokens } from './looks'

export type { Look }

// 作風（looks.ts）を見本の要素の style に直す（Issue #102）。
// 色は --rc-* を上書きする（@theme inline なので、bg-bg などはその場で var(--rc-bg) を読む）。
// 形・書体は --look-* で渡し、RichPreview の rounded-[var(--look-item-r,8px)] などが読む（無いときは #100 の値）

const kebab = (k: string) => k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())

const avatarRadius = { circle: '9999px', square: '3px', squircle: '32%' } as const

export function lookRootStyle(l: Look): Record<string, string> {
  const t = l.tokens
  const vars: Record<string, string> = {}
  for (const [k, v] of Object.entries(t) as [keyof Tokens, Tokens[keyof Tokens]][]) {
    if (k === 'avatars' || k === 'avatarText' || v === undefined) continue
    vars[`--rc-${kebab(k)}`] = v as string
  }
  // ボタン（shadcn/ui）の focus の輪は文字用の色
  vars['--rc-on-accent'] = t.onBrand
  t.avatars?.forEach((a, i) => (vars[`--rc-avatar-${i + 1}`] = a))
  if (t.avatarText) vars['--rc-avatar-text'] = t.avatarText
  const s = l.shape
  vars['--look-panel-r'] = `${s.panelRadius}px`
  vars['--look-item-r'] = s.itemRadius >= 999 ? '9999px' : `${s.itemRadius}px`
  vars['--look-tile-r'] = `${Math.min(Math.max(s.itemRadius, s.panelRadius / 2), 14)}px`
  vars['--look-avatar-r'] = avatarRadius[s.avatar]
  if (l.headFont) vars['--look-head-font'] = fontStacks[l.headFont]
  vars.fontFamily = fontStacks[l.font ?? 'sans']
  return vars
}

// 外枠（ワークスペースの列とサイドバーの地）。模様はグラデーションの上に重ねる
export function lookFrameStyle(l: Look): CSSProperties {
  const t = l.tokens
  const base = l.frameBg ?? `linear-gradient(180deg, ${t.sidebarTop}, ${t.sidebar} 45%)`
  const g = l.shape.gap
  return {
    background: l.sidebarPattern ? `${patternCss(l.sidebarPattern)}, ${base}` : base,
    padding: `${g}px ${g}px ${g}px 0`,
  }
}

export function lookMainStyle(l: Look): CSSProperties {
  const s = l.shape
  const layers: string[] = []
  if (l.marginLine) {
    const c = rgbaOf(l.marginLine.ink, l.marginLine.alpha)
    layers.push(`linear-gradient(90deg, transparent 10px, ${c} 10px 11.5px, transparent 11.5px)`)
  }
  if (l.mainPattern) layers.push(patternCss(l.mainPattern))
  const ground = l.glass ? rgbaOf(l.glass.veil, l.glass.alpha) : l.tokens.bg
  return {
    background: [...layers, ground].join(', '),
    borderRadius: `${s.panelRadius}px`,
    boxShadow: s.panelShadow ?? 'none',
    border: s.panelBorder,
    backdropFilter: l.glass ? 'blur(18px) saturate(1.4)' : undefined,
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
