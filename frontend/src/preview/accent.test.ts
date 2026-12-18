import { describe, expect, it } from 'vitest'
import { pickAccent } from './accent'

// 見本の ?accent= の判定（Issue #96）。a〜f だけ受け付け、それ以外は既定の a
describe('pickAccent', () => {
  it.each(['a', 'b', 'c', 'd', 'e', 'f'])('%s はそのまま', (v) => {
    expect(pickAccent(v)).toBe(v)
  })
  it.each([
    ['g', '範囲の外'],
    ['', '空'],
    ['C', '大文字'],
    ['ab', '2 文字'],
  ])('%s（%s）は a に戻る', (v) => {
    expect(pickAccent(v)).toBe('a')
  })
  it('指定なし（null）は a', () => {
    expect(pickAccent(null)).toBe('a')
  })
})
