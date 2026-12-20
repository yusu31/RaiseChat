// 見本の色の案（theme.css の [data-accent='x'] と対応）。Issue #96
export const accents = ['a', 'b', 'c', 'd', 'e', 'f'] as const
export type Accent = (typeof accents)[number]

// ?accent= の値を案に直す。知らない値・指定なしは既定の a
export function pickAccent(value: string | null): Accent {
  return accents.find((a) => a === value) ?? 'a'
}

// ?rich= ・?empty= の値を真偽に直す。"1" だけ真（Issue #100）
export function flagOn(value: string | null): boolean {
  return value === '1'
}
