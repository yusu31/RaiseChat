// OKLCH（明るさ L 0〜1・鮮やかさ C・色相 h 度）から sRGB の #rrggbb を作る（Issue #106）。
// 色相だけを変えても明るさの段がそろうので、色違いの配色を同じ「明るさの設計」で作れる。
// 式は Björn Ottosson の Oklab（CSS Color 4 と同じ）。sRGB に収まらないときは鮮やかさを下げて収める

function toLinearSrgb(L: number, C: number, h: number): [number, number, number] {
  const a = C * Math.cos((h * Math.PI) / 180)
  const b = C * Math.sin((h * Math.PI) / 180)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

const inGamut = (rgb: number[]) => rgb.every((v) => v >= -0.0005 && v <= 1.0005)

const encode = (v: number) => {
  const c = Math.min(1, Math.max(0, v))
  const e = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055
  return Math.round(e * 255)
    .toString(16)
    .padStart(2, '0')
}

export function oklch(L: number, C: number, h: number): string {
  let c = C
  let rgb = toLinearSrgb(L, c, h)
  // はみ出す間は鮮やかさを 2% ずつ下げる（明るさと色相は変えない）
  while (!inGamut(rgb) && c > 0) {
    c = Math.max(0, c - C * 0.02)
    rgb = toLinearSrgb(L, c, h)
  }
  return '#' + rgb.map(encode).join('')
}
