import { expect, test } from 'vitest'
import { toneOf } from './avatarFace.ts'

// 人ごとのアバターの色（#108）。いつも 1〜6 で、同じ人は同じ色。値が欠けても落ちない

test.each([
  ['ふつうの ID', 'sato'],
  ['空の文字', ''],
  ['値が無い（模擬データで loginId が欠けていた）', undefined],
  ['サロゲートペアの文字', '𠮷野'],
  ['長い ID', 'a'.repeat(200)],
])('%s でも 1〜6 の整数', (_, loginId) => {
  const tone = toneOf(loginId)
  expect(Number.isInteger(tone)).toBe(true)
  expect(tone).toBeGreaterThanOrEqual(1)
  expect(tone).toBeLessThanOrEqual(6)
})

test('同じ人はいつも同じ色、値が無いときは 1 色目', () => {
  expect(toneOf('sato')).toBe(toneOf('sato'))
  expect(toneOf(undefined)).toBe(1)
})

test('6 色が人に散らばる（10 人で 3 色以上）', () => {
  const tones = new Set(['sato', 'suzuki', 'tanaka', 'yamada', 'ito', 'kato', 'kimura', 'abe', 'mori', 'ono'].map(toneOf))
  expect(tones.size).toBeGreaterThanOrEqual(3)
})
