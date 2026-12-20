/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { contrast, onGround } from '../preview/contrast'
import { checkLook, terminalVariants } from '../preview/looks'

// 本番の配色（theme.css の :root）が、本人の選んだ作風 12h と同じ値で、WCAG を満たすこと（Issue #108 の T-01）

// vitest は CSS の import を空にするので、ファイルを直接読む
// 画面のテストは frontend/ で動かす（CI も同じ）
const css = readFileSync('src/styles/theme.css', 'utf-8')
const rootBlock = css.match(/^:root \{([\s\S]*?)^\}/m)?.[1] ?? ''
const vars = Object.fromEntries([...rootBlock.matchAll(/--rc-([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]))
const v = (name: string) => {
  const value = vars[name]
  if (!value) throw new Error(`theme.css の :root に --rc-${name} が無い`)
  return value
}
const kebab = (k: string) => k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())

const look12h = terminalVariants.find((l) => l.id === '12h')!

test.each(Object.entries(look12h.tokens).filter(([k]) => k !== 'avatars'))('--rc-%s は 12h の値', (key, value) => {
  const name = key === 'avatarText' ? 'avatar-text' : kebab(key)
  expect(v(name).toLowerCase()).toBe(String(value).toLowerCase())
})

test('サイドバーのディザの色は 12h のシェーダーと同じ', () => {
  expect([v('sidebar'), v('sidebar-dither')]).toEqual([look12h.shader!.props.colorBack, look12h.shader!.props.colorFront])
})

test('アバターの地 6 色は 12h の値', () => {
  expect([1, 2, 3, 4, 5, 6].map((i) => v(`avatar-${i}`))).toEqual(look12h.tokens.avatars)
})

test.each(checkLook(look12h).map((c) => [c.label, c] as const))('12h の %s が基準を満たす', (_, c) => {
  expect(c.ratio).toBeGreaterThanOrEqual(c.min)
})

// 12h に無いので theme.css で足した色
const grounds = () => [v('bg'), v('surface'), onGround(v('hover'), v('bg')), onGround(v('selected'), v('bg'))]

test.each([
  ['危険の文字（エラー）が地と面に 4.5 以上', () => Math.min(...grounds().map((g) => contrast(v('danger'), g))), 4.5],
  ['危険のボタンの文字が 4.5 以上', () => contrast(v('on-danger'), v('danger')), 4.5],
  ['入力欄の枠が地と面に 3 以上', () => Math.min(contrast(v('input-border'), v('bg')), contrast(v('input-border'), v('surface'))), 3],
  ['メンションの文字が地に 4.5 以上', () => contrast(v('accent'), v('mention-bg')), 4.5],
  ['メンションの地の上の本文が 4.5 以上', () => contrast(v('text'), v('mention-bg')), 4.5],
  ['補助の文字（時刻・編集済み）が地・面・hover の行に 4.5 以上', () => Math.min(...grounds().map((g) => contrast(v('text-muted'), g))), 4.5],
  ['リンクの色が地に 4.5 以上', () => Math.min(...grounds().map((g) => contrast(v('accent'), g))), 4.5],
  ['ボタンの面が地に 3 以上', () => contrast(v('brand'), v('bg')), 3],
] as const)('%s', (_, ratio, min) => {
  expect(ratio()).toBeGreaterThanOrEqual(min)
})
