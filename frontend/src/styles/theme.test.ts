/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { contrast, onGround } from './contrast'

// 本番の配色（theme.css の :root）が、本人の選んだ作風 12h の値のままで、WCAG を満たすこと（Issue #108 の T-01）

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

// 本番の色が基準を満たすこと。見本（src/preview の looks.ts）は #108 の片付けで外したので、theme.css の値そのものを測る。
// 地の組み合わせは、見本で 12h を採点したとき（looks.ts の checkLook）と同じ考え方
const main = () => [v('bg'), onGround(v('hover'), v('bg')), onGround(v('selected'), v('bg')), v('surface')]
const sides = () => [v('sidebar'), v('sidebar-top'), v('sidebar-dither')]
const sideHover = () => [...sides(), ...sides().map((g) => onGround(v('sidebar-hover'), g))]
const sideAll = () => [...sideHover(), ...sides().map((g) => onGround(v('sidebar-selected'), g))]
const worst = (fg: string, grounds: string[]) => Math.min(...grounds.map((g) => contrast(onGround(fg, g), g)))

test('12h の値のまま（本人の決定 2026-12-20。変えるときは見本で本人に確かめる）', () => {
  expect([v('bg'), v('surface'), v('text'), v('brand'), v('accent'), v('sidebar'), v('sidebar-dither')]).toEqual([
    '#050f15',
    '#0a1820',
    '#d9effd',
    '#69caff',
    '#8ed5fe',
    '#01060a',
    '#001421',
  ])
})

test.each([
  ['本文', () => worst(v('text'), main()), 4.5],
  ['ボタンの文字', () => contrast(v('on-brand'), v('brand')), 4.5],
  ['サイドバーの文字', () => worst(v('sidebar-text'), sideAll()), 4.5],
  ['サイドバーの薄い文字', () => worst(v('sidebar-text-muted'), sideHover()), 4.5],
  ['サイドバーのアイコン', () => worst(v('sidebar-text-muted'), sideAll()), 3],
  ['未読のバッジの数字', () => contrast(v('sidebar-badge-text'), v('sidebar-badge')), 4.5],
  ['未読のバッジと地', () => worst(v('sidebar-badge'), sides()), 3],
  ['選択の目印', () => Math.min(...sides().map((g) => contrast(v('sidebar-focus'), onGround(v('sidebar-selected'), g)))), 3],
  ['アバターの文字', () => Math.min(...[1, 2, 3, 4, 5, 6].map((i) => contrast(v('avatar-text'), v(`avatar-${i}`)))), 4.5],
] as const)('%s が基準を満たす', (_, ratio, min) => {
  expect(ratio()).toBeGreaterThanOrEqual(min)
})

// 12h の見本に無かったので theme.css で足した色
const grounds = () => [v('bg'), v('surface'), onGround(v('hover'), v('bg')), onGround(v('selected'), v('bg'))]

test.each([
  ['危険の文字（エラー）が地と面に 4.5 以上', () => Math.min(...grounds().map((g) => contrast(v('danger'), g))), 4.5],
  ['危険のボタンの文字が 4.5 以上', () => contrast(v('on-danger'), v('danger')), 4.5],
  ['入力欄の枠が地と面に 3 以上', () => Math.min(contrast(v('input-border'), v('bg')), contrast(v('input-border'), v('surface'))), 3],
  ['メンションの文字が地に 4.5 以上', () => contrast(v('accent'), v('mention-bg')), 4.5],
  ['メンションの地の上の本文が 4.5 以上', () => contrast(v('text'), v('mention-bg')), 4.5],
  ['補助の文字（時刻・編集済み）が地・面・hover の行に 4.5 以上', () => Math.min(...grounds().map((g) => contrast(v('text-muted'), g))), 4.5],
  ['リンクの色が地に 4.5 以上', () => Math.min(...grounds().map((g) => contrast(v('accent'), g))), 4.5],
  ['コードの文字がコードの地に 4.5 以上', () => contrast(v('code-text'), v('code-bg')), 4.5],
  ['コードブロックの本文がコードの地に 4.5 以上', () => contrast(v('text'), v('code-bg')), 4.5],
  ['コードの枠が地に 3 以上', () => Math.min(...grounds().map((g) => contrast(v('code-border'), g))), 3],
  ['ボタンの面が地に 3 以上', () => contrast(v('brand'), v('bg')), 3],
] as const)('%s', (_, ratio, min) => {
  expect(ratio()).toBeGreaterThanOrEqual(min)
})
