// WCAG 2.x のコントラスト比の計算（見本の作風を確かめるため。Issue #102）
// 色は '#rrggbb' か 'rgba(r, g, b, a)'。半透明の色は、下の色と重ねた結果で測る

type Rgb = [number, number, number]

function parse(color: string): { rgb: Rgb; alpha: number } {
  const hex = /^#([0-9a-f]{6})$/i.exec(color)
  if (hex) {
    const n = parseInt(hex[1], 16)
    return { rgb: [(n >> 16) & 255, (n >> 8) & 255, n & 255], alpha: 1 }
  }
  const rgba = /^rgba\(\s*(\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\s*\)$/.exec(color)
  if (rgba) return { rgb: [+rgba[1], +rgba[2], +rgba[3]], alpha: +rgba[4] }
  throw new Error(`読めない色: ${color}`)
}

const toHex = (rgb: Rgb) => '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')

// ink を alpha の濃さで base に重ねた色（不透明）
export function over(ink: string, alpha: number, base: string): string {
  const a = parse(ink).rgb
  const b = solid(base)
  return toHex([0, 1, 2].map((i) => a[i] * alpha + parse(b).rgb[i] * (1 - alpha)) as Rgb)
}

// 半透明の色は白の上に置いたものとして不透明に直す（地が分かるときは over を使う）
export function solid(color: string, base = '#ffffff'): string {
  const { rgb, alpha } = parse(color)
  if (alpha === 1) return toHex(rgb)
  return over(toHex(rgb), alpha, base)
}

// 地の上に色を置いた結果（半透明の色を地と重ねる）
export function onGround(color: string, ground: string): string {
  const { rgb, alpha } = parse(color)
  return alpha === 1 ? toHex(rgb) : over(toHex(rgb), alpha, ground)
}

export function rgbaOf(ink: string, alpha: number): string {
  const [r, g, b] = parse(ink).rgb
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function luminance(color: string): number {
  const [r, g, b] = parse(solid(color)).rgb.map((v) => {
    const c = v / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
