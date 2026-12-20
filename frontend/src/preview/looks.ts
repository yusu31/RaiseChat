import { contrast, onGround, over, rgbaOf, solid } from './contrast'
import { oklch } from './oklch'

// 作風の違う 20 案（Issue #102 で作り、#104 で作り直した）。?look=01〜20 で見本（?rich=1 の部品）に当てる。
// #104 の方針（調査: Obsidian Projects/RaiseChat/2026-12-20_作風の作り直しの調査.md）:
//   ①模様を面いっぱいに敷かない（光は端だけ・粒は 3〜6%・柄は面積を絞る）
//   ②質感は GPU のシェーダー（@paper-design/shaders-react）と実写（ambientCG・CC0）で作る
//   ③書体を作風ごとに変える（@fontsource・OFL）
//   ④文字が乗る所は、シェーダーが出しうる色・実写を掛け合わせた最も暗い色まで WCAG で測る
// 値の正本はこのファイル。見本も見本帳（design-looks.html）もテストも、ここを読む

export type Tokens = {
  bg: string
  surface: string
  text: string
  textMuted: string
  border: string
  hover: string
  selected: string
  brand: string
  onBrand: string
  accent: string
  sidebar: string
  sidebarTop: string
  sidebarText: string
  sidebarTextMuted: string
  sidebarHover: string
  sidebarSelected: string
  sidebarBadge: string
  sidebarBadgeText: string
  sidebarFocus: string
  avatars?: string[]
  avatarText?: string
}

// CSS で描く模様は「格子」だけ残す（方眼ノート・図面は線そのものが題材のため）
type PatternKind = 'grid' | 'blueprint'
export type Pattern = { kind: PatternKind; ink: string; alpha: number; size: number }

// サイドバーの地に敷くシェーダー。props の中の色（#rrggbb）を、文字が乗りうる色としてテストが全部拾う
export type ShaderKind = 'paper' | 'grain' | 'mesh' | 'staticMesh' | 'dither' | 'dotGrid' | 'warp' | 'waves' | 'godRays'
export type ShaderSpec = { kind: ShaderKind; props: Record<string, unknown> }

// 実写の質感（textures/*.webp。白黒にして、最も暗い所を min の割合にそろえた物）を地の色に掛け合わせる
export type TextureName = 'paper' | 'crumple' | 'kraft' | 'linen' | 'tweed'
export const textureMin: Record<TextureName, number> = {
  // WebP の圧縮で少し暗い画素が出るので、作った値より 0.02 低く見積もる（textures/LICENSE.md）
  paper: 0.84,
  crumple: 0.82,
  kraft: 0.78,
  linen: 0.78,
  tweed: 0.78,
}
export type Texture = { name: TextureName; size: number }

export type FontKey = 'sans' | 'zenKaku' | 'zenMincho' | 'shippori' | 'klee' | 'dot' | 'rounded' | 'plex' | 'decol'
export type IconWeight = 'thin' | 'light' | 'regular' | 'bold' | 'fill' | 'duotone'

export type Look = {
  id: string
  name: string
  designer: string
  aim: string
  caution: string
  tokens: Tokens
  shader?: ShaderSpec
  sidebarTexture?: Texture
  mainTexture?: Texture
  mainPattern?: Pattern
  sidebarPattern?: Pattern
  // 本文の面の上端だけに置く光（色）。文字の後ろに来るので地の計算に入れる
  light?: string
  glass?: { veil: string; alpha: number }
  shape: {
    panelRadius: number
    itemRadius: number
    avatar: 'circle' | 'square' | 'squircle'
    gap: number
    panelBorder?: string
    panelShadow?: string
  }
  font: FontKey
  headFont: FontKey
  headWeight?: number
  icon: IconWeight
  marginLine?: { ink: string; alpha: number }
}

export const fontStacks: Record<FontKey, string> = {
  sans: "'Noto Sans JP Variable', system-ui, sans-serif",
  zenKaku: "'Zen Kaku Gothic New', 'Noto Sans JP Variable', sans-serif",
  zenMincho: "'Zen Old Mincho', 'Yu Mincho', serif",
  shippori: "'Shippori Mincho', 'Yu Mincho', serif",
  klee: "'Klee One', 'Noto Sans JP Variable', sans-serif",
  dot: "'DotGothic16', 'Noto Sans JP Variable', sans-serif",
  rounded: "'M PLUS Rounded 1c', 'Noto Sans JP Variable', sans-serif",
  // IBM Plex Mono は日本語を持たないので、日本語は BIZ UD ゴシック（Windows）か Noto に落ちる
  plex: "'IBM Plex Mono', 'BIZ UDGothic', 'Noto Sans JP Variable', monospace",
  decol: "'Kaisei Decol', 'Yu Mincho', serif",
}

const pastel = ['#ffc3c0', '#edce92', '#a7dfac', '#6fe3e6', '#add6fe', '#f0c2fb']
const soft = '0 1px 2px rgba(0, 0, 0, 0.06), 0 4px 16px rgba(0, 0, 0, 0.08)'
const deep = '0 1px 0 rgba(255, 255, 255, 0.04) inset, 0 12px 40px rgba(0, 0, 0, 0.35)'
const veil = (a: number) => `rgba(255, 255, 255, ${a})`
const shade = (a: number) => `rgba(0, 0, 0, ${a})`

export const looks: Look[] = [
  {
    id: '01',
    name: '藍染と和紙',
    designer: '工芸の器や紙を撮るように画面を組む、和のブランドデザイナー',
    aim: 'サイドバーは藍で染めた紙（繊維と小さなしわを GPU で描く）、本文は生成りの水彩紙の実写。朱はボタンの 1 点だけ。見出しは Zen Old Mincho',
    caution: '本文の紙は最も暗い所で 16% 沈む。写真やファイルの白と並ぶと地が黄みに見える',
    tokens: {
      bg: '#fbf7ee', surface: '#f2ecdf', text: '#24211c', textMuted: '#56503f', border: '#e3dac6',
      hover: 'rgba(60, 40, 10, 0.04)', selected: 'rgba(60, 40, 10, 0.08)', brand: '#b83a24', onBrand: '#ffffff', accent: '#9e3220',
      sidebar: '#1c2b4f', sidebarTop: '#1c2b4f', sidebarText: '#ffffff', sidebarTextMuted: '#cfd7ec',
      sidebarHover: veil(0.08), sidebarSelected: veil(0.15),
      sidebarBadge: '#f0b84a', sidebarBadgeText: '#1a1a1a', sidebarFocus: '#f0b84a',
    },
    shader: {
      kind: 'paper',
      props: { colorBack: '#1c2b4f', colorPaper: '#22345e', colorShadow: '#111b34', roughness: 0.35, fiber: 0.5, fiberSize: 0.25, crumples: 0.25, folds: 0.15, drops: 0, seed: 4 },
    },
    mainTexture: { name: 'paper', size: 512 },
    shape: { panelRadius: 10, itemRadius: 6, avatar: 'circle', gap: 8, panelShadow: soft },
    font: 'zenKaku',
    headFont: 'zenMincho',
    icon: 'thin',
  },
  {
    id: '02',
    name: 'グラファイトと信号の橙',
    designer: '開発者向け SaaS の、暗い画面を専門にするプロダクトデザイナー',
    aim: '全面が黒鉛色。光は左上の 1 点だけ（粒子つきのグラデーション）、線は白 8% の 1px。橙は未読とボタンだけ。等幅の見出し',
    caution: '全画面が暗い形（ダイアログ・ログイン画面も暗く作り直すことになる）',
    tokens: {
      bg: '#17181b', surface: '#1e2024', text: '#ececef', textMuted: '#9da0a8', border: '#2a2c31',
      hover: '#1c1e22', selected: '#22252a', brand: '#ff6a1a', onBrand: '#1a1a1a', accent: '#ff8a4c',
      sidebar: '#101113', sidebarTop: '#101113', sidebarText: '#f2f2f3', sidebarTextMuted: '#a9acb4',
      sidebarHover: veil(0.06), sidebarSelected: veil(0.1),
      sidebarBadge: '#ff6a1a', sidebarBadgeText: '#1a1a1a', sidebarFocus: '#ff6a1a',
      avatars: ['#3a2a24', '#33302a', '#233328', '#22323a', '#2a2c3e', '#36283a'], avatarText: '#ececef',
    },
    shader: {
      kind: 'grain',
      props: { colorBack: '#101113', colors: ['#3a2416', '#24190f'], shape: 'corners', softness: 0.9, intensity: 0.25, noise: 0.22, speed: 0 },
    },
    light: 'rgba(255, 140, 60, 0.07)',
    shape: { panelRadius: 12, itemRadius: 6, avatar: 'circle', gap: 8, panelBorder: '1px solid rgba(255, 255, 255, 0.08)', panelShadow: deep },
    font: 'zenKaku',
    headFont: 'plex',
    icon: 'light',
  },
  {
    id: '03',
    name: '深い海のメッシュ',
    designer: '決済サービスのような、色の溶け合いで上質さを出すブランドデザイナー',
    aim: '紺・青緑・赤紫の 4 色を大きくぼかして溶かしたサイドバー（粒子 6%）。本文は白で、上端に青い光を薄く。ボタンはラズベリー',
    caution: 'サイドバーの色は場所で変わる。4 色のどこでも白い文字が 4.5 以上になる暗さに抑えた',
    tokens: {
      bg: '#ffffff', surface: '#f5f6fa', text: '#1a1d2b', textMuted: '#555a6e', border: '#e5e7ef',
      hover: '#f6f7fb', selected: '#eef0f7', brand: '#c92a62', onBrand: '#ffffff', accent: '#b0244f',
      sidebar: '#0b3350', sidebarTop: '#0b3350', sidebarText: '#ffffff', sidebarTextMuted: '#d3deea',
      sidebarHover: veil(0.08), sidebarSelected: veil(0.15),
      sidebarBadge: '#ff9ec0', sidebarBadgeText: '#1a1a1a', sidebarFocus: '#ff9ec0',
    },
    shader: {
      kind: 'staticMesh',
      props: { colors: ['#0b3350', '#123a70', '#4a1a52', '#0c4a4f'], positions: 42, waveX: 0.4, waveY: 0.3, mixing: 0.8, grainOverlay: 0.06, grainMixer: 0.15 },
    },
    light: 'rgba(18, 58, 112, 0.06)',
    shape: { panelRadius: 14, itemRadius: 8, avatar: 'circle', gap: 8, panelShadow: soft },
    font: 'zenKaku',
    headFont: 'zenKaku',
    headWeight: 900,
    icon: 'duotone',
  },
  {
    id: '04',
    name: '極夜のオーロラ',
    designer: '動きで奥行きを出すモーションデザイナー',
    aim: '暗い空にゆっくり動くオーロラ（メッシュグラデーション・動く速さ 0.15）。本文はすりガラス。丸ゴシックの見出しで柔らかく',
    caution: 'ゆっくり動く。動きを減らす設定の人には止める必要がある（作り直しで対応）。すりガラスは描画が重い',
    tokens: {
      bg: '#ffffff', surface: '#f2f5f7', text: '#16202a', textMuted: '#4d5966', border: '#e1e7ec',
      hover: 'rgba(15, 118, 110, 0.05)', selected: 'rgba(15, 118, 110, 0.09)', brand: '#0f766e', onBrand: '#ffffff', accent: '#0d635c',
      sidebar: '#0c1730', sidebarTop: '#0c1730', sidebarText: '#ffffff', sidebarTextMuted: '#d0dbe6',
      sidebarHover: veil(0.08), sidebarSelected: veil(0.15),
      sidebarBadge: '#7ff0d6', sidebarBadgeText: '#0c1730', sidebarFocus: '#7ff0d6',
    },
    shader: {
      kind: 'mesh',
      props: { colors: ['#0c1730', '#12405a', '#2b2560', '#0b3a44'], distortion: 0.8, swirl: 0.35, grainOverlay: 0.05, speed: 0.15 },
    },
    glass: { veil: '#ffffff', alpha: 0.84 },
    shape: { panelRadius: 18, itemRadius: 10, avatar: 'circle', gap: 10, panelShadow: '0 10px 40px rgba(0, 0, 0, 0.3)' },
    font: 'zenKaku',
    headFont: 'rounded',
    headWeight: 800,
    icon: 'duotone',
  },
  {
    id: '05',
    name: 'スイスの赤',
    designer: 'スイス派（国際タイポグラフィ様式）のタイポグラファー',
    aim: '飾りを捨て、書体の太さと大きさ・赤い太罫・細い格子だけで組む。何も敷かないこと自体が作風',
    caution: '冷たく見えやすい。角丸 0 は他の画面（ダイアログなど）も全部合わせる必要がある',
    tokens: {
      bg: '#ffffff', surface: '#f4f4f4', text: '#111111', textMuted: '#555555', border: '#111111',
      hover: '#f6f6f6', selected: '#ececec', brand: '#d62718', onBrand: '#ffffff', accent: '#c0201a',
      sidebar: '#ffffff', sidebarTop: '#ffffff', sidebarText: '#111111', sidebarTextMuted: '#555555',
      sidebarHover: '#f2f2f2', sidebarSelected: '#ececec',
      sidebarBadge: '#d62718', sidebarBadgeText: '#ffffff', sidebarFocus: '#d62718',
    },
    mainPattern: { kind: 'grid', ink: '#000000', alpha: 0.03, size: 24 },
    shape: { panelRadius: 0, itemRadius: 0, avatar: 'square', gap: 0, panelBorder: '1px solid #111111', panelShadow: 'inset 0 6px 0 #d62718' },
    font: 'zenKaku',
    headFont: 'zenKaku',
    headWeight: 900,
    icon: 'bold',
  },
  {
    id: '06',
    name: 'リソグラフの刷り',
    designer: 'リソグラフ（孔版印刷）で zine を作るイラストレーター',
    aim: '刷り色の青に、紫がかったインクを刷りの網目（8×8 のディザ）で重ねたサイドバー。本文は実写の紙。見出しは Kaisei Decol',
    caution: '網目の濃い所でも白い文字が 4.5 以上になる濃さにした',
    tokens: {
      bg: '#f5f0e6', surface: '#ede6d8', text: '#1f2340', textMuted: '#40425a', border: '#ddd4c2',
      hover: 'rgba(31, 35, 64, 0.04)', selected: 'rgba(31, 35, 64, 0.08)', brand: '#c8187a', onBrand: '#ffffff', accent: '#94115a',
      sidebar: '#2541b8', sidebarTop: '#2541b8', sidebarText: '#ffffff', sidebarTextMuted: '#e4e8ff',
      sidebarHover: veil(0.1), sidebarSelected: veil(0.17),
      sidebarBadge: '#ffe34d', sidebarBadgeText: '#1a1a1a', sidebarFocus: '#ffe34d',
    },
    shader: { kind: 'dither', props: { colorBack: '#2541b8', colorFront: '#4b33a6', shape: 'simplex', type: '8x8', size: 2, scale: 0.6, speed: 0 } },
    mainTexture: { name: 'paper', size: 512 },
    shape: { panelRadius: 6, itemRadius: 4, avatar: 'circle', gap: 8, panelShadow: '4px 4px 0 rgba(200, 24, 122, 0.4)' },
    font: 'zenKaku',
    headFont: 'decol',
    headWeight: 700,
    icon: 'fill',
  },
  {
    id: '07',
    name: 'ドットの夜',
    designer: 'ゲームの UI を手がけるピクセルアーティスト',
    aim: 'ドットの書体（DotGothic16）と、2 色のディザ（点の粗密）で描く夜空のサイドバー。角丸なし、2px の線',
    caution: 'ドットの書体は小さい文字で読みにくい人がいる。本文の長文には向かないかもしれない',
    tokens: {
      bg: '#f4f4f0', surface: '#e9e9e2', text: '#1a1c2c', textMuted: '#4a4d5e', border: '#1a1c2c',
      hover: '#ebebe4', selected: '#e2e2d9', brand: '#b13e53', onBrand: '#ffffff', accent: '#9c3448',
      sidebar: '#1a1c2c', sidebarTop: '#1a1c2c', sidebarText: '#f4f4f0', sidebarTextMuted: '#c2c3d0',
      sidebarHover: veil(0.08), sidebarSelected: veil(0.15),
      sidebarBadge: '#ffcd75', sidebarBadgeText: '#1a1c2c', sidebarFocus: '#ffcd75',
    },
    shader: { kind: 'dither', props: { colorBack: '#1a1c2c', colorFront: '#262b56', shape: 'simplex', type: '4x4', size: 3, speed: 0 } },
    shape: { panelRadius: 0, itemRadius: 0, avatar: 'square', gap: 8, panelBorder: '2px solid #1a1c2c', panelShadow: '4px 4px 0 #1a1c2c' },
    font: 'dot',
    headFont: 'dot',
    icon: 'bold',
  },
  {
    id: '08',
    name: '黄色のブルータリズム',
    designer: 'ブルータリズムの Web デザイナー',
    aim: '真っ黄色の地に、同じ黄の濃淡の波（色を足さずに質感だけ出す）。太い黒枠とずらした影、等幅の見出し',
    caution: '強いので長時間は疲れるおそれ。好みが大きく分かれる',
    tokens: {
      bg: '#fffdf3', surface: '#fff6c2', text: '#111111', textMuted: '#4a4636', border: '#111111',
      hover: '#fff8d6', selected: '#fff0a0', brand: '#111111', onBrand: '#ffe14d', accent: '#1a44c8',
      sidebar: '#ffe14d', sidebarTop: '#ffe14d', sidebarText: '#111111', sidebarTextMuted: '#3d3820',
      sidebarHover: shade(0.05), sidebarSelected: shade(0.1),
      sidebarBadge: '#111111', sidebarBadgeText: '#ffe14d', sidebarFocus: '#111111',
    },
    shader: { kind: 'waves', props: { colorBack: '#ffe14d', colorFront: '#f8d83a', frequency: 0.25, amplitude: 0.18, spacing: 1.4, proportion: 0.12, softness: 0.35, rotation: 20, scale: 0.8 } },
    shape: { panelRadius: 0, itemRadius: 0, avatar: 'square', gap: 12, panelBorder: '3px solid #111111', panelShadow: '6px 6px 0 #111111' },
    font: 'zenKaku',
    headFont: 'plex',
    headWeight: 600,
    icon: 'bold',
  },
  {
    id: '09',
    name: '星図',
    designer: '天文台の図録を手がけるエディトリアルデザイナー',
    aim: '濃紺に、明るさの揃わない小さな星（点の大きさと濃さに幅のある点の格子）。見出しはしっぽり明朝、差し色は金',
    caution: '全画面が暗い形。星は文字の後ろでも 4.5 を割らない暗さに抑えた',
    tokens: {
      bg: '#11162e', surface: '#171d3a', text: '#e8eaf4', textMuted: '#a6acc8', border: '#28305a',
      hover: '#161c38', selected: '#1d2445', brand: '#e5b85c', onBrand: '#11162e', accent: '#f0c977',
      sidebar: '#0a0e22', sidebarTop: '#0a0e22', sidebarText: '#ffffff', sidebarTextMuted: '#d6daec',
      sidebarHover: veil(0.06), sidebarSelected: veil(0.12),
      sidebarBadge: '#e5b85c', sidebarBadgeText: '#11162e', sidebarFocus: '#f4d48f',
      avatars: ['#f4b8c0', '#f2d495', '#a8dfb8', '#8edfe4', '#b2c9ff', '#e2bdf7'], avatarText: '#11162e',
    },
    shader: { kind: 'dotGrid', props: { colorBack: '#0a0e22', colorFill: '#3f4a80', colorStroke: '#0a0e22', size: 1.4, gapX: 26, gapY: 26, sizeRange: 0.9, opacityRange: 0.9, shape: 'circle' } },
    light: 'rgba(229, 184, 92, 0.05)',
    shape: { panelRadius: 14, itemRadius: 8, avatar: 'circle', gap: 8, panelBorder: '1px solid #28305a', panelShadow: deep },
    font: 'zenKaku',
    headFont: 'shippori',
    headWeight: 800,
    icon: 'thin',
  },
  {
    id: '10',
    name: '雑誌の誌面',
    designer: '文芸誌のアートディレクター',
    aim: 'サイドバーは紙の実写、本文は無地のクリーム。しっぽり明朝の大きな見出しと黒い罫線。黒と朱の 2 色刷り',
    caution: '明朝の見出しは大きくしてある。小さい文字はゴシックのまま',
    tokens: {
      bg: '#f7f3ea', surface: '#efe9dc', text: '#1b1b1b', textMuted: '#4f4b43', border: '#1b1b1b',
      hover: 'rgba(27, 27, 27, 0.04)', selected: 'rgba(27, 27, 27, 0.08)', brand: '#c8102e', onBrand: '#ffffff', accent: '#8f0b21',
      sidebar: '#ede6d6', sidebarTop: '#ede6d6', sidebarText: '#1b1b1b', sidebarTextMuted: '#47433b',
      sidebarHover: shade(0.05), sidebarSelected: shade(0.09),
      sidebarBadge: '#c8102e', sidebarBadgeText: '#ffffff', sidebarFocus: '#1b1b1b',
    },
    sidebarTexture: { name: 'paper', size: 512 },
    shape: { panelRadius: 0, itemRadius: 0, avatar: 'circle', gap: 10, panelBorder: '1px solid #1b1b1b' },
    font: 'zenKaku',
    headFont: 'shippori',
    headWeight: 800,
    icon: 'thin',
  },
  {
    id: '11',
    name: '北欧のリネン',
    designer: '北欧のテキスタイルに学ぶインテリアデザイナー',
    aim: 'セージ色に染めたリネンの実写（織り目が見える）をサイドバーに。本文は無地。丸ゴシックで柔らかく、差し色はテラコッタ',
    caution: '布の織り目で、サイドバーの地が場所によって最大 22% 沈む（その色でも文字は 4.5 以上）',
    tokens: {
      bg: '#fbfbf7', surface: '#f1f3ec', text: '#22302a', textMuted: '#52604f', border: '#e0e5da',
      hover: '#f3f5ef', selected: '#e9eee4', brand: '#3f6b4c', onBrand: '#ffffff', accent: '#355c41',
      sidebar: '#d9e8d1', sidebarTop: '#d9e8d1', sidebarText: '#16201b', sidebarTextMuted: '#2f3b33',
      sidebarHover: shade(0.05), sidebarSelected: shade(0.09),
      sidebarBadge: '#8f3523', sidebarBadgeText: '#ffffff', sidebarFocus: '#8f3523',
    },
    sidebarTexture: { name: 'linen', size: 360 },
    shape: { panelRadius: 18, itemRadius: 12, avatar: 'circle', gap: 10, panelShadow: soft },
    font: 'rounded',
    headFont: 'rounded',
    headWeight: 800,
    icon: 'regular',
  },
  {
    id: '12',
    name: '端末の燐光',
    designer: '開発者の道具を作るインダストリアルデザイナー',
    aim: '黒に近い緑の地に、ブラウン管のような細かいディザ。等幅の書体（IBM Plex Mono）と燐光の緑',
    caution: '全画面が暗い形。日本語は等幅でない書体に落ちる（Plex Mono は日本語を持たない）',
    tokens: {
      bg: '#0a0e0b', surface: '#111813', text: '#d7f5dd', textMuted: '#8fb79a', border: '#1f2d23',
      hover: '#0f1611', selected: '#142019', brand: '#39d353', onBrand: '#06110a', accent: '#5cf07a',
      sidebar: '#050806', sidebarTop: '#050806', sidebarText: '#c6f7cf', sidebarTextMuted: '#86ab90',
      sidebarHover: veil(0.05), sidebarSelected: veil(0.09),
      sidebarBadge: '#39d353', sidebarBadgeText: '#06110a', sidebarFocus: '#39d353',
      avatars: ['#1f3b2a', '#2a3a1c', '#173436', '#2c2a3e', '#3a2a24', '#1c3324'], avatarText: '#c6f7cf',
    },
    shader: { kind: 'dither', props: { colorBack: '#050806', colorFront: '#0d1a11', shape: 'wave', type: '2x2', size: 2, speed: 0 } },
    shape: { panelRadius: 4, itemRadius: 2, avatar: 'square', gap: 6, panelBorder: '1px solid #1f2d23' },
    font: 'plex',
    headFont: 'plex',
    headWeight: 600,
    icon: 'light',
  },
  {
    id: '13',
    name: '夕焼けの粒子',
    designer: '写真のような粒子感を好むグラフィックデザイナー',
    aim: '朱・紅・紅紫が波のように溶ける、粒子つきのグラデーション（フィルムの粒子 30%）。見出しは Kaisei Decol',
    caution: 'いちばん明るい朱の所でも白い文字が 4.5 以上になるよう、朱を暗めにした',
    tokens: {
      bg: '#fff9f5', surface: '#fbefe8', text: '#2a1a1f', textMuted: '#62505a', border: '#f0dfd6',
      hover: '#fcf1ea', selected: '#f7e3d8', brand: '#c2410c', onBrand: '#ffffff', accent: '#a8380a',
      sidebar: '#5e1247', sidebarTop: '#5e1247', sidebarText: '#ffffff', sidebarTextMuted: '#fde9e2',
      sidebarHover: veil(0.08), sidebarSelected: veil(0.14),
      sidebarBadge: '#ffd166', sidebarBadgeText: '#1a1a1a', sidebarFocus: '#ffe4a3',
    },
    shader: {
      kind: 'grain',
      props: { colorBack: '#5e1247', colors: ['#972f0b', '#7d2130', '#6a1a4c'], shape: 'wave', softness: 1, intensity: 0.2, noise: 0.3, speed: 0 },
    },
    light: 'rgba(194, 65, 12, 0.05)',
    shape: { panelRadius: 16, itemRadius: 10, avatar: 'circle', gap: 8, panelShadow: '0 10px 30px rgba(80, 10, 40, 0.3)' },
    font: 'zenKaku',
    headFont: 'decol',
    headWeight: 700,
    icon: 'duotone',
  },
  {
    id: '14',
    name: '青焼きの図面',
    designer: '工業製品の図面に学ぶ情報デザイナー',
    aim: '青焼き（サイアノタイプ）のまだらな紙を GPU で描き、その上に白い方眼。見出しは等幅',
    caution: '方眼が 2 段（細い線と太い線）なので、交わる所の濃さで測ってある',
    tokens: {
      bg: '#f5f9ff', surface: '#e9f1fc', text: '#0b2545', textMuted: '#42567a', border: '#c9d8ee',
      hover: '#edf3fc', selected: '#e1ebf9', brand: '#1565c0', onBrand: '#ffffff', accent: '#0d4fa0',
      sidebar: '#0c3466', sidebarTop: '#0c3466', sidebarText: '#ffffff', sidebarTextMuted: '#dde8f8',
      sidebarHover: veil(0.07), sidebarSelected: veil(0.13),
      sidebarBadge: '#ffd54f', sidebarBadgeText: '#0b2545', sidebarFocus: '#ffe17f',
    },
    shader: {
      kind: 'paper',
      props: { colorBack: '#0c3466', colorPaper: '#11407a', colorShadow: '#082850', roughness: 0.5, fiber: 0.25, crumples: 0.45, folds: 0.4, foldSizeX: 0.5, drops: 0.15, seed: 11 },
    },
    sidebarPattern: { kind: 'blueprint', ink: '#ffffff', alpha: 0.05, size: 12 },
    mainPattern: { kind: 'grid', ink: '#1565c0', alpha: 0.05, size: 20 },
    shape: { panelRadius: 4, itemRadius: 2, avatar: 'square', gap: 8, panelBorder: '1px solid #0c3466' },
    font: 'zenKaku',
    headFont: 'plex',
    headWeight: 600,
    icon: 'thin',
  },
  {
    id: '15',
    name: '方眼ノートとクラフト紙',
    designer: '文房具のパッケージデザイナー',
    aim: '本文は方眼と赤い余白線のノート、サイドバーはクラフト紙の実写。見出しは手書きに近い Klee One で、ノートに書いたように',
    caution: '方眼は 9%。手書き風の書体は、くだけた印象になる',
    tokens: {
      bg: '#fffef8', surface: '#f7f4e8', text: '#2b2b2b', textMuted: '#4b4942', border: '#e6e1cf',
      hover: 'rgba(60, 50, 20, 0.04)', selected: 'rgba(60, 50, 20, 0.08)', brand: '#2a63a3', onBrand: '#ffffff', accent: '#1c4777',
      sidebar: '#d8bf96', sidebarTop: '#d8bf96', sidebarText: '#1e160c', sidebarTextMuted: '#281e10',
      sidebarHover: shade(0.06), sidebarSelected: shade(0.11),
      sidebarBadge: '#1e160c', sidebarBadgeText: '#fffef8', sidebarFocus: '#1e160c',
    },
    sidebarTexture: { name: 'kraft', size: 420 },
    mainPattern: { kind: 'grid', ink: '#4a90c2', alpha: 0.09, size: 20 },
    marginLine: { ink: '#e05a5a', alpha: 0.5 },
    shape: { panelRadius: 6, itemRadius: 6, avatar: 'circle', gap: 8, panelShadow: '0 2px 0 rgba(0, 0, 0, 0.08), 0 6px 18px rgba(60, 40, 10, 0.12)' },
    font: 'zenKaku',
    headFont: 'klee',
    headWeight: 600,
    icon: 'duotone',
  },
  {
    id: '16',
    name: '苔むす森',
    designer: 'アウトドアブランドのデザイナー',
    aim: '深い緑が有機的に揺らぐ地（GPU のゆがみ模様）。見出しは Zen Old Mincho、未読は黄緑',
    caution: '緑の系統は Element・LINE などと近い（以前の採点の③）',
    tokens: {
      bg: '#fbfcf8', surface: '#f0f3ea', text: '#1f2a22', textMuted: '#525d4c', border: '#dfe5d6',
      hover: '#f3f6ee', selected: '#e8eddf', brand: '#3f7d4e', onBrand: '#ffffff', accent: '#356b42',
      sidebar: '#16261c', sidebarTop: '#16261c', sidebarText: '#eef5ef', sidebarTextMuted: '#b8cbbb',
      sidebarHover: veil(0.06), sidebarSelected: veil(0.12),
      sidebarBadge: '#d4e157', sidebarBadgeText: '#16261c', sidebarFocus: '#d4e157',
    },
    shader: { kind: 'warp', props: { colors: ['#16261c', '#1f3a28', '#27432c', '#1a2f21'], proportion: 0.45, softness: 1, distortion: 0.25, swirl: 0.6, swirlIterations: 8, shape: 'edge', shapeScale: 0.2, speed: 0 } },
    shape: { panelRadius: 12, itemRadius: 8, avatar: 'circle', gap: 8, panelShadow: soft },
    font: 'zenKaku',
    headFont: 'zenMincho',
    headWeight: 700,
    icon: 'regular',
  },
  {
    id: '17',
    name: '苺のキャンディ',
    designer: 'お菓子のブランドのパッケージデザイナー',
    aim: '濃い苺色のなかで、明暗だけがゆっくり溶ける単色のメッシュ。丸ゴシック、角丸を大きく、ミントのボタン',
    caution: '学習チームの道具としては軽く見えるおそれ。ゆっくり動く',
    tokens: {
      bg: '#fff8fb', surface: '#fdeef5', text: '#2a1020', textMuted: '#664857', border: '#f5dde8',
      hover: '#fdf0f6', selected: '#fbe3ee', brand: '#00a389', onBrand: '#1a1a1a', accent: '#006257',
      sidebar: '#990f48', sidebarTop: '#990f48', sidebarText: '#ffffff', sidebarTextMuted: '#ffeaf2',
      sidebarHover: veil(0.09), sidebarSelected: veil(0.15),
      sidebarBadge: '#8ff5dd', sidebarBadgeText: '#1a1a1a', sidebarFocus: '#8ff5dd',
    },
    shader: { kind: 'mesh', props: { colors: ['#990f48', '#a8124f', '#860c40', '#9e1550'], distortion: 0.9, swirl: 0.5, grainOverlay: 0.04, speed: 0.2 } },
    shape: { panelRadius: 24, itemRadius: 999, avatar: 'circle', gap: 10, panelShadow: '0 10px 30px rgba(194, 24, 91, 0.18)' },
    font: 'rounded',
    headFont: 'rounded',
    headWeight: 800,
    icon: 'fill',
  },
  {
    id: '18',
    name: '黒と金',
    designer: '高級ブランドのアートディレクター',
    aim: '黒の地に、上から差す金色の淡い光の筋（GPU の光線）。細い金の罫、しっぽり明朝の見出し。色は黒・白・金だけ',
    caution: '金は白の上では文字に使えないので、文字用は暗い金（#6b520f）',
    tokens: {
      bg: '#ffffff', surface: '#f7f5f0', text: '#141414', textMuted: '#57544d', border: '#e5e0d3',
      hover: '#faf8f3', selected: '#f1ede3', brand: '#141414', onBrand: '#d4b35a', accent: '#6b520f',
      sidebar: '#0e0e0e', sidebarTop: '#0e0e0e', sidebarText: '#f3efe6', sidebarTextMuted: '#cfc9bb',
      sidebarHover: veil(0.06), sidebarSelected: veil(0.11),
      sidebarBadge: '#d4b35a', sidebarBadgeText: '#0e0e0e', sidebarFocus: '#d4b35a',
    },
    shader: { kind: 'godRays', props: { colorBack: '#0e0e0e', colorBloom: '#3a2f18', colors: ['#4f3f1d', '#2e2616'], density: 0.25, spotty: 0.15, midSize: 0.15, midIntensity: 0.6, intensity: 0.9, bloom: 0.5, offsetY: -0.6, speed: 0 } },
    shape: { panelRadius: 0, itemRadius: 0, avatar: 'circle', gap: 1, panelBorder: '1px solid #d4b35a' },
    font: 'zenKaku',
    headFont: 'shippori',
    headWeight: 800,
    icon: 'thin',
  },
  {
    id: '19',
    name: '青磁の釉',
    designer: '陶芸の器のブランドデザイナー',
    aim: '青磁の釉（うわぐすり）が流れたような淡い緑青の地（GPU のゆがみ模様）。差し色は鉄釉の赤茶。見出しは Kaisei Decol',
    caution: '明るい形は未読の目立ち方が暗い形より弱い（以前の採点の①）',
    tokens: {
      bg: '#fbf9f4', surface: '#f2efe6', text: '#1f2d28', textMuted: '#3d4842', border: '#e3dfd3',
      hover: 'rgba(31, 45, 40, 0.04)', selected: 'rgba(31, 45, 40, 0.08)', brand: '#2f6f62', onBrand: '#ffffff', accent: '#285f54',
      sidebar: '#c8ddd3', sidebarTop: '#c8ddd3', sidebarText: '#132019', sidebarTextMuted: '#2c3a33',
      sidebarHover: shade(0.05), sidebarSelected: shade(0.09),
      sidebarBadge: '#8a3b2a', sidebarBadgeText: '#ffffff', sidebarFocus: '#8a3b2a',
    },
    shader: { kind: 'warp', props: { colors: ['#c8ddd3', '#b5d0c4', '#d6e6de', '#bcd6cb'], proportion: 0.5, softness: 1, distortion: 0.3, swirl: 0.8, swirlIterations: 10, shape: 'stripes', shapeScale: 0.15, rotation: 80, speed: 0 } },
    shape: { panelRadius: 20, itemRadius: 10, avatar: 'circle', gap: 10, panelShadow: soft },
    font: 'zenKaku',
    headFont: 'decol',
    headWeight: 700,
    icon: 'regular',
  },
  {
    id: '20',
    name: 'クロームと電光の青',
    designer: '2000 年前後の未来感（Y2K）を今の精度で描くデザイナー',
    aim: '銀と薄紫が金属のように映り込むサイドバー（静止したメッシュ）。電光の青のボタン、丸ゴシックの太い見出し',
    caution: '明るい形。銀の地では未読のバッジを濃い青にして地との差を 3 以上にした',
    tokens: {
      bg: '#ffffff', surface: '#f3f3f8', text: '#1b1b24', textMuted: '#52525f', border: '#e2e2ec',
      hover: '#f6f6fa', selected: '#ececf4', brand: '#2f3fe0', onBrand: '#ffffff', accent: '#2a37c4',
      sidebar: '#dcdce6', sidebarTop: '#dcdce6', sidebarText: '#14141c', sidebarTextMuted: '#363642',
      sidebarHover: shade(0.05), sidebarSelected: shade(0.09),
      sidebarBadge: '#2f3fe0', sidebarBadgeText: '#ffffff', sidebarFocus: '#1a2499',
    },
    shader: { kind: 'staticMesh', props: { colors: ['#f5f7ff', '#aab0c8', '#e6e1f4', '#c2bdd8'], positions: 12, waveX: 0.8, waveY: 0.6, mixing: 0.25, grainOverlay: 0.05 } },
    shape: { panelRadius: 16, itemRadius: 10, avatar: 'squircle', gap: 10, panelShadow: '0 1px 0 rgba(255, 255, 255, 0.8) inset, 0 8px 30px rgba(40, 40, 80, 0.12)' },
    font: 'zenKaku',
    headFont: 'rounded',
    headWeight: 800,
    icon: 'duotone',
  },
]

// 作風 12（端末の燐光）の色違い 10 案（Issue #106。本人が 12 を選び「緑ではなく、ほかの色味も」）。
// 作り（暗い地・等幅の書体・ディザ・形）は 12 のまま、色相 h だけを変える。明るさ L と鮮やかさ C の段は OKLCH で全案そろえる
const base12 = looks.find((l) => l.id === '12')!
const hues: [id: string, name: string, h: number, chroma: number, aim: string][] = [
  ['12a', '琥珀', 70, 1, '古い端末の琥珀色の燐光。暖かく、夜の作業でまぶしさが少ない'],
  ['12b', '橙', 50, 1, '信号の橙。琥珀より強く、未読とボタンがはっきり立つ'],
  ['12c', '珊瑚', 28, 1, '赤に寄せた珊瑚。警告の赤とは明るさで区別する'],
  ['12d', '薔薇', 5, 1, '青みのある薔薇色。暗い地の上で柔らかく光る'],
  ['12e', '紅紫', 340, 1, 'ネオン管のような紅紫。いちばん派手な案'],
  ['12f', '菫', 300, 1, '菫色。紫の他社（Teams・Discord）より赤寄りで明るい'],
  ['12g', '藍', 270, 1, '青紫の藍。落ち着いた夜の画面'],
  ['12h', '空', 235, 1, '空色。冷たく澄んだ光で、長時間でも目が疲れにくい方向'],
  ['12i', '氷', 205, 1, '青緑に近い氷の色。緑の 12 にいちばん近いが、緑ではない'],
  ['12j', '白燐（無彩色）', 0, 0, '色を持たない白い燐光。黒と灰色と白だけで、差し色も白'],
]

export const terminalVariants: Look[] = hues.map(([id, name, h, k, aim]) => {
  const c = (L: number, C: number, dh = 0) => oklch(L, C * k, h + dh)
  const brand = c(0.8, 0.16)
  const onBrand = c(0.15, 0.03)
  const sidebar = c(0.115, 0.018)
  const sidebarText = c(0.93, 0.05)
  return {
    ...base12,
    id,
    name: `端末の燐光・${name}`,
    aim: `${aim}。12 の作り（暗い地・等幅の書体・ディザ）はそのままで、色相だけを変えた`,
    caution: '全画面が暗い形。色は OKLCH の明るさをそろえて作ったので、色相が違っても読みやすさはほぼ同じ',
    tokens: {
      bg: c(0.16, 0.02), surface: c(0.2, 0.025), text: c(0.94, 0.03), textMuted: c(0.76, 0.045), border: c(0.29, 0.035),
      hover: c(0.185, 0.022), selected: c(0.215, 0.03), brand, onBrand, accent: c(0.84, 0.13),
      sidebar, sidebarTop: sidebar, sidebarText, sidebarTextMuted: c(0.74, 0.05),
      sidebarHover: 'rgba(255, 255, 255, 0.05)', sidebarSelected: 'rgba(255, 255, 255, 0.09)',
      sidebarBadge: brand, sidebarBadgeText: onBrand, sidebarFocus: brand,
      avatars: [0, 40, -40, 80, -80, 120].map((dh) => c(0.33, 0.06, dh)), avatarText: sidebarText,
    },
    shader: { kind: 'dither', props: { ...base12.shader!.props, colorBack: sidebar, colorFront: c(0.18, 0.04) } },
  }
})

// ?look= の値を作風に直す。01〜20 と 12 の色違い（12a〜12j）だけ。知らない値・指定なしは作風なし（今の見本のまま）
export function pickLook(value: string | null): Look | undefined {
  return [...looks, ...terminalVariants].find((l) => l.id === value)
}

// シェーダーの props に入っている色（#rrggbb）を全部拾う。グラデーションはこれらの間の色なので、両端で測れば足りる
export function shaderColors(s: ShaderSpec): string[] {
  const out: string[] = []
  const walk = (v: unknown) => {
    if (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)) out.push(v)
    else if (Array.isArray(v)) v.forEach(walk)
  }
  Object.values(s.props).forEach(walk)
  return out
}

// 色に割合を掛ける（CSS の multiply で白黒の質感を重ねたときの、最も暗い所）
function mul(color: string, f: number): string {
  const hex = solid(color).slice(1)
  const ch = [0, 2, 4].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * f))
  return '#' + ch.map((v) => v.toString(16).padStart(2, '0')).join('')
}

// 線が交わる所は重なって濃くなる。最も濃い所の濃さ
function worstAlpha(p: Pattern): number {
  const a = p.alpha
  if (p.kind === 'grid') return 1 - (1 - a) ** 2
  return 1 - (1 - a) ** 2 * (1 - a / 2) ** 2
}

function withExtras(bases: string[], tex?: Texture, pat?: Pattern): string[] {
  const textured = tex ? [...bases, ...bases.map((b) => mul(b, textureMin[tex.name]))] : bases
  return pat ? [...textured, ...textured.map((b) => over(pat.ink, worstAlpha(pat), b))] : textured
}

// サイドバーで文字が乗りうる地（不透明の色）
function sidebarBases(l: Look): string[] {
  const t = l.tokens
  const base = l.shader ? shaderColors(l.shader) : [t.sidebar, t.sidebarTop]
  return withExtras(base, l.sidebarTexture, l.sidebarPattern)
}

function mainBases(l: Look): string[] {
  const t = l.tokens
  const g = l.glass
  const sc = l.shader ? shaderColors(l.shader) : []
  let base = g ? [t.bg, ...sc.map((c) => over(g.veil, g.alpha, c))] : [t.bg]
  if (l.light) base = [...base, ...base.map((b) => onGround(l.light!, b))]
  // 方眼ノートの余白線は本文の左の余白（10px の位置。文字・ボタンは 20px より右）に引くので、地に含めない
  return withExtras(base, l.mainTexture, l.mainPattern)
}

export type Check = { label: string; ratio: number; min: number }

// 文字は 4.5、文字でない部品（ボタンの面・バッジ・選択の目印・アイコン）は 3。複数の地があるときは最も低い値
export function checkLook(l: Look): Check[] {
  const t = l.tokens
  const worst = (fg: string, grounds: string[]) => Math.min(...grounds.map((g) => contrast(onGround(fg, g), g)))
  const mains = mainBases(l)
  const mainAll = [...mains, ...mains.map((g) => onGround(t.hover, g)), ...mains.map((g) => onGround(t.selected, g)), solid(t.surface, t.bg)]
  const sides = sidebarBases(l)
  const sideHover = [...sides, ...sides.map((g) => onGround(t.sidebarHover, g))]
  const sideAll = [...sideHover, ...sides.map((g) => onGround(t.sidebarSelected, g))]
  const mentionBg = over(t.brand, 0.16, solid(t.bg))
  const avatars = t.avatars ?? pastel
  const avatarText = t.avatarText ?? '#242424'
  return [
    { label: '本文', ratio: worst(t.text, mainAll), min: 4.5 },
    { label: '薄い文字（時刻など）', ratio: worst(t.textMuted, mainAll), min: 4.5 },
    { label: 'リンク・メンション', ratio: Math.min(worst(t.accent, mains), contrast(t.accent, mentionBg)), min: 4.5 },
    { label: 'ボタンの面と地', ratio: worst(t.brand, mains), min: 3 },
    { label: 'ボタンの文字', ratio: contrast(t.onBrand, t.brand), min: 4.5 },
    { label: 'サイドバーの文字', ratio: worst(t.sidebarText, sideAll), min: 4.5 },
    // 薄い文字は見出し・検索欄（地と hover の上）だけ。選択中の行で薄い色を使うのはアイコン（部品なので 3）
    { label: 'サイドバーの薄い文字', ratio: worst(t.sidebarTextMuted, sideHover), min: 4.5 },
    { label: 'サイドバーのアイコン', ratio: worst(t.sidebarTextMuted, sideAll), min: 3 },
    { label: '未読のバッジの数字', ratio: contrast(t.sidebarBadgeText, t.sidebarBadge), min: 4.5 },
    { label: '未読のバッジと地', ratio: worst(t.sidebarBadge, sides), min: 3 },
    {
      label: '選択の目印',
      ratio: Math.min(...sides.map((g) => contrast(t.sidebarFocus, onGround(t.sidebarSelected, g)))),
      min: 3,
    },
    { label: 'アバターの文字', ratio: Math.min(...avatars.map((a) => contrast(avatarText, a))), min: 4.5 },
  ]
}

// 格子を CSS の背景にする（同じ ink・alpha をテストでも使う）
export function patternCss(p: Pattern): string {
  const c = rgbaOf(p.ink, p.alpha)
  const s = p.size
  if (p.kind === 'grid') {
    return `linear-gradient(${c} 1px, transparent 1px) 0 0 / ${s}px ${s}px, linear-gradient(90deg, ${c} 1px, transparent 1px) 0 0 / ${s}px ${s}px`
  }
  const minor = rgbaOf(p.ink, p.alpha / 2)
  const big = s * 5
  return [
    `linear-gradient(${c} 1px, transparent 1px) 0 0 / ${big}px ${big}px`,
    `linear-gradient(90deg, ${c} 1px, transparent 1px) 0 0 / ${big}px ${big}px`,
    `linear-gradient(${minor} 1px, transparent 1px) 0 0 / ${s}px ${s}px`,
    `linear-gradient(90deg, ${minor} 1px, transparent 1px) 0 0 / ${s}px ${s}px`,
  ].join(', ')
}
