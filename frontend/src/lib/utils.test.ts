import { describe, expect, it } from 'vitest'
import { cn } from './utils'

// shadcn/ui の部品は cn で「既定のクラス＋呼ぶ側のクラス」をつなぐ。ぶつかったら呼ぶ側を残せないと見た目の上書きが効かない
describe('cn', () => {
  it('同じ種類の Tailwind のクラスがぶつかったら後ろを残す', () => {
    expect(cn('rounded-lg px-2', 'rounded-sm')).toBe('px-2 rounded-sm')
  })

  it('偽の値は捨て、オブジェクトは真のキーだけ残す', () => {
    expect(cn('a', false, null, undefined, { b: true, c: false })).toBe('a b')
  })

  it('トークンの色どうしもぶつかりとして扱う', () => {
    expect(cn('bg-primary', 'bg-sidebar-badge')).toBe('bg-sidebar-badge')
  })
})
