import { describe, expect, it } from 'vitest'
import { contrast, over } from './contrast'
import { checkLook, looks, pickLook, terminalVariants } from './looks'
import { oklch } from './oklch'

describe('contrast（WCAG の比）', () => {
  it('白と黒は 21', () => {
    expect(contrast('#ffffff', '#000000')).toBeCloseTo(21, 1)
  })
  it('同じ色は 1', () => {
    expect(contrast('#767676', '#767676')).toBe(1)
  })
  it('#767676 と白は 4.54（WCAG の境目の有名な値）', () => {
    expect(contrast('#767676', '#ffffff')).toBeCloseTo(4.54, 2)
  })
  it('半透明の色は地と重ねた色で測る（黒 50% を白に重ねると #808080）', () => {
    expect(over('#000000', 0.5, '#ffffff')).toBe('#808080')
  })
})

describe('pickLook（?look= の読み取り）', () => {
  it('01〜20 はその作風を返す', () => {
    expect(pickLook('01')?.id).toBe('01')
    expect(pickLook('20')?.id).toBe('20')
  })
  it('知らない値・空・指定なしは作風なし（今の見本のまま）', () => {
    expect(pickLook('21')).toBeUndefined()
    expect(pickLook('1')).toBeUndefined()
    expect(pickLook('')).toBeUndefined()
    expect(pickLook(null)).toBeUndefined()
  })
})

describe('20 の作風', () => {
  it('ちょうど 20 案で、番号が重ならない', () => {
    expect(looks).toHaveLength(20)
    expect(new Set(looks.map((l) => l.id)).size).toBe(20)
  })

  // 文字は 4.5、ボタン・バッジなど文字でない部品は 3（WCAG 1.4.3・1.4.11）。模様は最も濃い所で測る
  it.each(looks.map((l) => [l.id, l.name, l] as const))('%s %s は WCAG の基準を全部満たす', (_id, _name, look) => {
    const failed = checkLook(look)
      .filter((c) => c.ratio < c.min)
      .map((c) => `${c.label} ${c.ratio.toFixed(2)} < ${c.min}`)
    expect(failed).toEqual([])
  })
})

describe('oklch（OKLCH から sRGB へ）', () => {
  it('白・黒', () => {
    expect(oklch(1, 0, 0)).toBe('#ffffff')
    expect(oklch(0, 0, 0)).toBe('#000000')
  })
  it('既知の値: oklch(0.628 0.2577 29.23) は #ff0000', () => {
    expect(oklch(0.628, 0.2577, 29.23)).toBe('#ff0000')
  })
  it('既知の値: oklch(0.5198 0.1769 142.5) は #008000', () => {
    expect(oklch(0.5198, 0.1769, 142.5)).toBe('#008000')
  })
  it('sRGB に収まらない鮮やかさは、収まるまで下げる（はみ出さない）', () => {
    expect(oklch(0.9, 0.4, 150)).toMatch(/^#[0-9a-f]{6}$/)
  })
})

describe('作風 12 の色違い（Issue #106）', () => {
  it('10 案で、番号が重ならず、?look= で選べる', () => {
    expect(terminalVariants).toHaveLength(10)
    expect(new Set(terminalVariants.map((l) => l.id)).size).toBe(10)
    for (const v of terminalVariants) expect(pickLook(v.id)).toBe(v)
  })
  it.each(terminalVariants.map((l) => [l.id, l.name, l] as const))('%s %s は WCAG の基準を全部満たす', (_id, _name, look) => {
    const failed = checkLook(look)
      .filter((c) => c.ratio < c.min)
      .map((c) => `${c.label} ${c.ratio.toFixed(2)} < ${c.min}`)
    expect(failed).toEqual([])
  })
})
