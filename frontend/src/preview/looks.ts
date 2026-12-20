import { contrast, onGround, over, rgbaOf, solid } from './contrast'

// 作風の違う 20 案（Issue #102）。?look=01〜20 で見本（?rich=1 の部品）に当てる。
// 1 案＝色のトークン＋模様＋形（角丸・枠・影）＋書体。書体は入っている Noto Sans JP と OS の書体だけ（新しく入れない）。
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

type PatternKind =
  | 'dots'
  | 'grid'
  | 'blueprint'
  | 'stripes'
  | 'checker'
  | 'seigaiha'
  | 'asanoha'
  | 'washi'
  | 'scan'
  | 'topo'
  | 'stars'
  | 'halftone'
  | 'linen'
  | 'squiggle'

// 模様は ink を alpha の濃さで重ねる。線が交わる所は濃くなるので、最も濃い所（worstAlpha）で文字を測る
export type Pattern = { kind: PatternKind; ink: string; alpha: number; size: number }

export type FontKey = 'sans' | 'serif' | 'mono' | 'kyokasho'

export type Look = {
  id: string
  name: string
  designer: string
  aim: string
  caution: string
  tokens: Tokens
  sidebarPattern?: Pattern
  mainPattern?: Pattern
  // サイドバーの地を縦のグラデーションやオーロラにするとき（CSS）。文字が乗りうる色は frameColors に挙げて測る
  frameBg?: string
  frameColors?: string[]
  // 本文の面を半透明（すりガラス）にするとき。下に透ける色は frameColors
  glass?: { veil: string; alpha: number }
  shape: {
    panelRadius: number
    itemRadius: number
    avatar: 'circle' | 'square' | 'squircle'
    gap: number
    panelBorder?: string
    panelShadow?: string
  }
  font?: FontKey
  headFont?: FontKey
  // 本文の面の左の余白に引く線（方眼ノートの余白線）。文字・ボタンが乗らない位置なので測らない
  marginLine?: { ink: string; alpha: number }
}

export const fontStacks: Record<FontKey, string> = {
  sans: "'Noto Sans JP Variable', system-ui, sans-serif",
  serif: "'Yu Mincho', 'YuMincho', 'Hiragino Mincho ProN', serif",
  mono: "'BIZ UDGothic', ui-monospace, Consolas, monospace",
  // Windows 10 以降に入っている UD デジタル教科書体（手書きに近い学習用の書体）。無い OS ではゴシック
  kyokasho: "'UD Digi Kyokasho NP-R', 'UD デジタル 教科書体 NP-R', 'Noto Sans JP Variable', sans-serif",
}

const pastel = ['#ffc3c0', '#edce92', '#a7dfac', '#6fe3e6', '#add6fe', '#f0c2fb']
const soft = '0 1px 2px rgba(0, 0, 0, 0.06), 0 4px 16px rgba(0, 0, 0, 0.08)'

export const looks: Look[] = [
  {
    id: '01',
    name: '藍と和紙',
    designer: '和の工芸を下敷きにするデザイナー',
    aim: '藍の地に和紙の繊維、本文は生成り。朱をボタンに一点だけ使う。他社に無い「紙の手ざわり」で、長く読む本文の白のまぶしさも下げる',
    caution: '模様は繊維のかすれで、文字の下では最も濃くて 7%。生成りの地は写真やファイルの白と差が出る',
    tokens: {
      bg: '#fbf8f1', surface: '#f3eee3', text: '#26221c', textMuted: '#5f584d', border: '#e2dbcc',
      hover: '#f5f0e5', selected: '#ece5d6', brand: '#c2412a', onBrand: '#ffffff', accent: '#a83822',
      sidebar: '#1f2c52', sidebarTop: '#2a3a68', sidebarText: '#ffffff', sidebarTextMuted: '#c8cfe3',
      sidebarHover: 'rgba(255, 255, 255, 0.08)', sidebarSelected: 'rgba(255, 255, 255, 0.16)',
      sidebarBadge: '#f0b84a', sidebarBadgeText: '#1a1a1a', sidebarFocus: '#f0b84a',
    },
    sidebarPattern: { kind: 'washi', ink: '#ffffff', alpha: 0.07, size: 180 },
    mainPattern: { kind: 'washi', ink: '#8a7550', alpha: 0.05, size: 220 },
    shape: { panelRadius: 10, itemRadius: 6, avatar: 'circle', gap: 8, panelShadow: soft },
    headFont: 'serif',
  },
  {
    id: '02',
    name: '市松と千歳緑',
    designer: '伝統文様を幾何学として扱うグラフィックデザイナー',
    aim: '深い緑に市松模様。四角の繰り返しが「整理された場所」を感じさせる。未読は黄色のバッジで、暗い地との差が大きい',
    caution: '四角いアバター・小さめの角丸で硬い印象。市松は 5% と薄くしてある',
    tokens: {
      bg: '#ffffff', surface: '#f3f6f4', text: '#1f2421', textMuted: '#58625c', border: '#dfe5e1',
      hover: '#f4f7f5', selected: '#e8eeea', brand: '#2f7d5b', onBrand: '#ffffff', accent: '#2a6f51',
      sidebar: '#183d2f', sidebarTop: '#1f493a', sidebarText: '#ffffff', sidebarTextMuted: '#e4f0ea',
      sidebarHover: 'rgba(255, 255, 255, 0.08)', sidebarSelected: 'rgba(255, 255, 255, 0.16)',
      sidebarBadge: '#f4d35e', sidebarBadgeText: '#1a1a1a', sidebarFocus: '#f4d35e',
    },
    sidebarPattern: { kind: 'checker', ink: '#ffffff', alpha: 0.05, size: 28 },
    shape: { panelRadius: 6, itemRadius: 4, avatar: 'square', gap: 8, panelShadow: soft },
  },
  {
    id: '03',
    name: '青海波と珊瑚',
    designer: '和柄を現代の配色に置き換えるテキスタイルデザイナー',
    aim: '紺に青海波（波の文様）、差し色は珊瑚。紺は信頼、珊瑚は温かさで、紺一色の業務アプリとの差を作る',
    caution: '珊瑚のボタンの文字は黒（白だと 4.5 に届かない）。波の線は最も濃くて 8%',
    tokens: {
      bg: '#fffaf6', surface: '#fbf1ea', text: '#1d2433', textMuted: '#56596a', border: '#eee2d9',
      hover: '#fcf3ec', selected: '#f6e6da', brand: '#e4572e', onBrand: '#1a1a1a', accent: '#b23f1c',
      sidebar: '#14284b', sidebarTop: '#1c3561', sidebarText: '#ffffff', sidebarTextMuted: '#c3cde2',
      sidebarHover: 'rgba(255, 255, 255, 0.08)', sidebarSelected: 'rgba(255, 255, 255, 0.16)',
      sidebarBadge: '#ff9b7a', sidebarBadgeText: '#1a1a1a', sidebarFocus: '#ffb59c',
    },
    sidebarPattern: { kind: 'seigaiha', ink: '#ffffff', alpha: 0.08, size: 40 },
    shape: { panelRadius: 14, itemRadius: 8, avatar: 'circle', gap: 8, panelShadow: soft },
  },
  {
    id: '04',
    name: '麻の葉と桜鼠',
    designer: '明るい和の配色を得意とするデザイナー',
    aim: '明るいサイドバーに麻の葉文様を薄く。くすんだ桜色で、暗いサイドバーの重さを避ける。未読は濃い紅のバッジで地との差 3 以上',
    caution: '明るい形は未読の目立ち方が暗い形より弱い（以前の採点の①）。文様は 10%',
    tokens: {
      bg: '#ffffff', surface: '#faf4f6', text: '#2d2226', textMuted: '#655358', border: '#eadfe2',
      hover: '#fbf6f7', selected: '#f3e8eb', brand: '#b0466a', onBrand: '#ffffff', accent: '#a03d5f',
      sidebar: '#f6eef0', sidebarTop: '#fbf6f7', sidebarText: '#2d2226', sidebarTextMuted: '#5f4d53',
      sidebarHover: 'rgba(120, 40, 70, 0.06)', sidebarSelected: 'rgba(120, 40, 70, 0.12)',
      sidebarBadge: '#a03d5f', sidebarBadgeText: '#ffffff', sidebarFocus: '#a03d5f',
    },
    sidebarPattern: { kind: 'asanoha', ink: '#b0667a', alpha: 0.1, size: 36 },
    shape: { panelRadius: 12, itemRadius: 8, avatar: 'circle', gap: 8, panelShadow: soft },
  },
  {
    id: '05',
    name: 'スイスの赤と格子',
    designer: 'スイス派（国際タイポグラフィ様式）のタイポグラファー',
    aim: '白・黒・赤だけ。角丸なし、細い線と格子で情報を区切る。飾りを捨てて文字の大きさと太さだけで階層を作る',
    caution: '冷たく見えやすい。四角いアバターと角丸 0 は、他の画面（ダイアログなど）も全部合わせる必要がある',
    tokens: {
      bg: '#ffffff', surface: '#f4f4f4', text: '#111111', textMuted: '#555555', border: '#111111',
      hover: '#f6f6f6', selected: '#ececec', brand: '#d62718', onBrand: '#ffffff', accent: '#c0201a',
      sidebar: '#ffffff', sidebarTop: '#ffffff', sidebarText: '#111111', sidebarTextMuted: '#555555',
      sidebarHover: '#f2f2f2', sidebarSelected: '#ececec',
      sidebarBadge: '#d62718', sidebarBadgeText: '#ffffff', sidebarFocus: '#d62718',
    },
    mainPattern: { kind: 'grid', ink: '#000000', alpha: 0.035, size: 24 },
    shape: { panelRadius: 0, itemRadius: 0, avatar: 'square', gap: 0, panelBorder: '1px solid #111111' },
  },
  {
    id: '06',
    name: 'ブルータリズムの黄',
    designer: 'ブルータリズムの Web デザイナー',
    aim: '太い黒の枠、ずらした黒い影、真っ黄色のサイドバー。わざと荒く作り、量産の画面に見えないことを最優先にする',
    caution: '強すぎて長時間は疲れるおそれ。好みが大きく分かれる',
    tokens: {
      bg: '#fffdf3', surface: '#fff6c2', text: '#111111', textMuted: '#4a4636', border: '#111111',
      hover: '#fff8d6', selected: '#fff0a0', brand: '#111111', onBrand: '#ffe14d', accent: '#1a44c8',
      sidebar: '#ffe14d', sidebarTop: '#ffe14d', sidebarText: '#111111', sidebarTextMuted: '#3d3820',
      sidebarHover: '#f7d42c', sidebarSelected: '#f0c800',
      sidebarBadge: '#111111', sidebarBadgeText: '#ffe14d', sidebarFocus: '#111111',
    },
    shape: {
      panelRadius: 0, itemRadius: 0, avatar: 'square', gap: 12,
      panelBorder: '3px solid #111111', panelShadow: '6px 6px 0 #111111',
    },
    headFont: 'mono',
  },
  {
    id: '07',
    name: 'メンフィスのポップ',
    designer: '80 年代メンフィス風のイラストレーター',
    aim: '薄紫の地に波線の模様、黒い縁取りとずらした影。遊び心で「学習の場を楽しく」に振る',
    caution: '模様が多いので、情報が増えると散らかって見えるおそれ',
    tokens: {
      bg: '#ffffff', surface: '#f6f1ff', text: '#231942', textMuted: '#5b5175', border: '#231942',
      hover: '#f8f4ff', selected: '#efe7ff', brand: '#7c3aed', onBrand: '#ffffff', accent: '#6d28d9',
      sidebar: '#efe7ff', sidebarTop: '#f6f1ff', sidebarText: '#231942', sidebarTextMuted: '#4f4570',
      sidebarHover: 'rgba(35, 25, 66, 0.06)', sidebarSelected: 'rgba(35, 25, 66, 0.12)',
      sidebarBadge: '#d61f69', sidebarBadgeText: '#ffffff', sidebarFocus: '#231942',
    },
    sidebarPattern: { kind: 'squiggle', ink: '#7c4dff', alpha: 0.14, size: 48 },
    shape: {
      panelRadius: 20, itemRadius: 12, avatar: 'squircle', gap: 12,
      panelBorder: '2px solid #231942', panelShadow: '5px 5px 0 #231942',
    },
  },
  {
    id: '08',
    name: 'オーロラのすりガラス',
    designer: 'グラスモーフィズムのプロダクトデザイナー',
    aim: '暗い地にオーロラの色の玉、本文はすりガラスの面。奥行きでリッチさを出す。色が 1 つに決まらないので他社と重ならない',
    caution: 'すりガラス（backdrop-filter）は描画が重い。古い端末で遅くなるおそれ',
    tokens: {
      bg: '#ffffff', surface: '#f4f2fb', text: '#1c1a2e', textMuted: '#55516b', border: '#e4e0f2',
      hover: 'rgba(109, 74, 255, 0.06)', selected: 'rgba(109, 74, 255, 0.1)', brand: '#6d4aff', onBrand: '#ffffff', accent: '#5a35f0',
      sidebar: '#17123a', sidebarTop: '#17123a', sidebarText: '#ffffff', sidebarTextMuted: '#e4e0f5',
      sidebarHover: 'rgba(255, 255, 255, 0.1)', sidebarSelected: 'rgba(255, 255, 255, 0.18)',
      sidebarBadge: '#ff8fb8', sidebarBadgeText: '#1a1a1a', sidebarFocus: '#ffd1e2',
    },
    frameBg:
      'radial-gradient(40% 50% at 10% 15%, rgba(109, 74, 255, 0.55), transparent 70%), radial-gradient(45% 55% at 85% 90%, rgba(19, 168, 168, 0.5), transparent 70%), radial-gradient(35% 45% at 70% 10%, rgba(232, 80, 138, 0.45), transparent 70%), #17123a',
    frameColors: [over('#6d4aff', 0.55, '#17123a'), over('#13a8a8', 0.5, '#17123a'), over('#e8508a', 0.45, '#17123a')],
    glass: { veil: '#ffffff', alpha: 0.82 },
    shape: { panelRadius: 18, itemRadius: 10, avatar: 'circle', gap: 10, panelShadow: '0 8px 32px rgba(0, 0, 0, 0.25)' },
  },
  {
    id: '09',
    name: 'ターミナルの緑',
    designer: '開発者向けツールのデザイナー',
    aim: '全体が暗い緑黒、等幅の書体、走査線。開発チーム（ペルソナの佐藤さんのチーム）の道具らしさに振り切る。夜の作業でまぶしくない',
    caution: '全画面が暗い形はまだどの画面も作っていない（ダイアログ・ログイン画面も作り直しになる）',
    tokens: {
      bg: '#0b0f0c', surface: '#131a15', text: '#d7f5dd', textMuted: '#8fb79a', border: '#1f2d23',
      hover: '#111a14', selected: '#16221a', brand: '#39d353', onBrand: '#06110a', accent: '#5cf07a',
      sidebar: '#070a08', sidebarTop: '#0b100c', sidebarText: '#c6f7cf', sidebarTextMuted: '#86ab90',
      sidebarHover: '#0f1711', sidebarSelected: '#15241a',
      sidebarBadge: '#39d353', sidebarBadgeText: '#06110a', sidebarFocus: '#39d353',
      avatars: ['#1f3b2a', '#2a3a1c', '#173436', '#2c2a3e', '#3a2a24', '#1c3324'], avatarText: '#c6f7cf',
    },
    mainPattern: { kind: 'scan', ink: '#ffffff', alpha: 0.025, size: 3 },
    shape: { panelRadius: 4, itemRadius: 2, avatar: 'square', gap: 6, panelBorder: '1px solid #1f2d23' },
    font: 'mono',
    headFont: 'mono',
  },
  {
    id: '10',
    name: '雑誌の誌面',
    designer: '雑誌のアートディレクター',
    aim: '見出しは明朝、紙はクリーム、黒と朱の 2 色刷り。サイドバーも紙で、黒い罫線で区切る。読み物としての落ち着きで、長文の議論を読みやすくする',
    caution: '明朝は OS の書体（Windows は游明朝）。小さい文字には使わず、見出しだけにした',
    tokens: {
      bg: '#f7f3ea', surface: '#efe9dc', text: '#1b1b1b', textMuted: '#57534b', border: '#d9d2c3',
      hover: '#f1ece1', selected: '#e9e2d3', brand: '#c8102e', onBrand: '#ffffff', accent: '#a50d26',
      sidebar: '#ece5d5', sidebarTop: '#f2ecdf', sidebarText: '#1b1b1b', sidebarTextMuted: '#524d43',
      sidebarHover: 'rgba(27, 27, 27, 0.05)', sidebarSelected: 'rgba(27, 27, 27, 0.1)',
      sidebarBadge: '#c8102e', sidebarBadgeText: '#ffffff', sidebarFocus: '#c8102e',
    },
    shape: { panelRadius: 2, itemRadius: 0, avatar: 'circle', gap: 8, panelBorder: '1px solid #1b1b1b' },
    headFont: 'serif',
  },
  {
    id: '11',
    name: '北欧のセージ',
    designer: '北欧のインテリアに学ぶ UI デザイナー',
    aim: 'くすんだ緑（セージ）と麻布の織り目、大きめの角丸。刺激を減らし、1 日中開いていても疲れにくい方向',
    caution: 'おとなしいので、未読のバッジ（テラコッタ）以外は目立たない',
    tokens: {
      bg: '#fcfcf9', surface: '#f2f4ee', text: '#22302a', textMuted: '#56645c', border: '#e1e6dd',
      hover: '#f4f6f1', selected: '#e9eee5', brand: '#3f6b4c', onBrand: '#ffffff', accent: '#355c41',
      sidebar: '#e6ede5', sidebarTop: '#eef3ed', sidebarText: '#22302a', sidebarTextMuted: '#425047',
      sidebarHover: 'rgba(34, 48, 42, 0.06)', sidebarSelected: 'rgba(34, 48, 42, 0.11)',
      sidebarBadge: '#b5462f', sidebarBadgeText: '#ffffff', sidebarFocus: '#a63f2a',
    },
    sidebarPattern: { kind: 'linen', ink: '#4b6b4f', alpha: 0.1, size: 6 },
    shape: { panelRadius: 18, itemRadius: 12, avatar: 'circle', gap: 10, panelShadow: soft },
  },
  {
    id: '12',
    name: '星空のミッドナイト',
    designer: '夜の配色を得意とするデザイナー',
    aim: '全体が濃紺、サイドバーに小さな星、ボタンはミントの光。夜に使う時間が長い人向けの、全面ダークの案',
    caution: '全画面が暗い形（09 と同じ注意）。星は小さく薄くして、文字に重なっても 4.5 を割らない濃さにした',
    tokens: {
      bg: '#121833', surface: '#18203f', text: '#e6e9f5', textMuted: '#a3abc8', border: '#34427a',
      hover: '#18203f', selected: '#1f2a52', brand: '#5eead4', onBrand: '#0b1026', accent: '#67e8f9',
      sidebar: '#0b1026', sidebarTop: '#10173a', sidebarText: '#ffffff', sidebarTextMuted: '#cdd2e8',
      sidebarHover: 'rgba(255, 255, 255, 0.07)', sidebarSelected: 'rgba(255, 255, 255, 0.13)',
      sidebarBadge: '#5eead4', sidebarBadgeText: '#0b1026', sidebarFocus: '#5eead4',
      avatars: ['#f9a8b8', '#f5d08a', '#9fe0b0', '#7fe0e6', '#a9c8ff', '#e3b5fb'], avatarText: '#0b1026',
    },
    sidebarPattern: { kind: 'stars', ink: '#ffffff', alpha: 0.18, size: 120 },
    shape: { panelRadius: 14, itemRadius: 8, avatar: 'circle', gap: 8, panelBorder: '1px solid #34427a', panelShadow: '0 8px 30px rgba(0, 0, 0, 0.35)' },
  },
  {
    id: '13',
    name: '夕焼けのグラデーション',
    designer: 'グラデーションを主役にするブランドデザイナー',
    aim: 'サイドバーを朱から深い紅紫への夕焼けに。単色の面が並ぶ他社に対して、1 枚の絵のような印象を作る',
    caution: '明るい朱の所でも白い文字が 4.5 を割らないよう、上端を暗めの朱にした',
    tokens: {
      bg: '#fff9f5', surface: '#fbefe8', text: '#2a1a1f', textMuted: '#65525a', border: '#f0dfd6',
      hover: '#fcf1ea', selected: '#f7e3d8', brand: '#c2410c', onBrand: '#ffffff', accent: '#b23a0b',
      sidebar: '#5e1247', sidebarTop: '#9c300b', sidebarText: '#ffffff', sidebarTextMuted: '#fde9e2',
      sidebarHover: 'rgba(255, 255, 255, 0.1)', sidebarSelected: 'rgba(255, 255, 255, 0.18)',
      sidebarBadge: '#ffd166', sidebarBadgeText: '#1a1a1a', sidebarFocus: '#ffe4a3',
    },
    frameBg: 'linear-gradient(180deg, #9c300b 0%, #83222f 45%, #5e1247 100%)',
    frameColors: ['#9c300b', '#83222f', '#5e1247'],
    shape: { panelRadius: 16, itemRadius: 10, avatar: 'circle', gap: 8, panelShadow: '0 10px 30px rgba(80, 10, 40, 0.3)' },
  },
  {
    id: '14',
    name: '設計図の青',
    designer: '工業製品の図面に学ぶ情報デザイナー',
    aim: '青焼きの方眼の上に白い線。見出しは等幅。「作るための道具」という性格を図面の見た目で出す',
    caution: '方眼が 2 段（細かい線と太い線）なので、交わる所の濃さで測ってある',
    tokens: {
      bg: '#f5f9ff', surface: '#e9f1fc', text: '#0b2545', textMuted: '#45597a', border: '#c9d8ee',
      hover: '#edf3fc', selected: '#e1ebf9', brand: '#1565c0', onBrand: '#ffffff', accent: '#0d4fa0',
      sidebar: '#0c3466', sidebarTop: '#0f3b73', sidebarText: '#ffffff', sidebarTextMuted: '#dde8f8',
      sidebarHover: 'rgba(255, 255, 255, 0.08)', sidebarSelected: 'rgba(255, 255, 255, 0.15)',
      sidebarBadge: '#ffd54f', sidebarBadgeText: '#0b2545', sidebarFocus: '#ffe17f',
    },
    sidebarPattern: { kind: 'blueprint', ink: '#ffffff', alpha: 0.06, size: 12 },
    mainPattern: { kind: 'grid', ink: '#1565c0', alpha: 0.05, size: 20 },
    shape: { panelRadius: 4, itemRadius: 2, avatar: 'square', gap: 8, panelBorder: '1px solid #0f3d75' },
    headFont: 'mono',
  },
  {
    id: '15',
    name: '方眼ノートとクラフト紙',
    designer: '文房具のパッケージデザイナー',
    aim: '本文は方眼ノート、サイドバーはクラフト紙、ボタンはボールペンの青。学習の場（RaiseTech の受講チーム）にいちばん近い道具の見た目',
    caution: '方眼は 9%。文字の背後にずっと線があるので、気になる人がいるかもしれない',
    tokens: {
      bg: '#fffef8', surface: '#f7f4e8', text: '#2b2b2b', textMuted: '#4f4d46', border: '#e6e1cf',
      hover: '#faf7ea', selected: '#f2eddb', brand: '#2a63a3', onBrand: '#ffffff', accent: '#235791',
      sidebar: '#cdb187', sidebarTop: '#d6bd96', sidebarText: '#241b10', sidebarTextMuted: '#43361f',
      sidebarHover: 'rgba(36, 27, 16, 0.07)', sidebarSelected: 'rgba(36, 27, 16, 0.13)',
      sidebarBadge: '#241b10', sidebarBadgeText: '#fffef8', sidebarFocus: '#241b10',
    },
    mainPattern: { kind: 'grid', ink: '#4a90c2', alpha: 0.09, size: 20 },
    marginLine: { ink: '#e05a5a', alpha: 0.5 },
    shape: { panelRadius: 6, itemRadius: 6, avatar: 'circle', gap: 8, panelShadow: '0 2px 0 rgba(0, 0, 0, 0.08), 0 6px 18px rgba(60, 40, 10, 0.12)' },
    font: 'kyokasho',
  },
  {
    id: '16',
    name: '苔と等高線',
    designer: 'アウトドアブランドのデザイナー',
    aim: '深い森の緑に地図の等高線。自然の色で目を休める。黄緑のバッジが暗い緑の上でよく目立つ',
    caution: '等高線は 10%。緑の系統は Element・LINE などと近い（以前の採点の③）',
    tokens: {
      bg: '#fbfcf8', surface: '#f0f3ea', text: '#1f2a22', textMuted: '#56614f', border: '#dfe5d6',
      hover: '#f3f6ee', selected: '#e8eddf', brand: '#3f7d4e', onBrand: '#ffffff', accent: '#356b42',
      sidebar: '#1c2b22', sidebarTop: '#24372c', sidebarText: '#eef5ef', sidebarTextMuted: '#b5c9b9',
      sidebarHover: 'rgba(255, 255, 255, 0.07)', sidebarSelected: 'rgba(255, 255, 255, 0.14)',
      sidebarBadge: '#d4e157', sidebarBadgeText: '#1c2b22', sidebarFocus: '#d4e157',
    },
    sidebarPattern: { kind: 'topo', ink: '#a3c9a8', alpha: 0.12, size: 160 },
    shape: { panelRadius: 12, itemRadius: 8, avatar: 'circle', gap: 8, panelShadow: soft },
  },
  {
    id: '17',
    name: 'キャンディのストライプ',
    designer: '子ども向け・お菓子のブランドデザイナー',
    aim: '濃いピンクに斜めのストライプ、ミントのボタン、丸い形。かたい業務アプリの反対側に振った、いちばん明るい性格の案',
    caution: '学習チームの道具としては軽く見えるおそれ。ミントのボタンの文字は黒',
    tokens: {
      bg: '#fff8fb', surface: '#fdeef5', text: '#2a1020', textMuted: '#6a4b5b', border: '#f5dde8',
      hover: '#fdf0f6', selected: '#fbe3ee', brand: '#00a389', onBrand: '#1a1a1a', accent: '#006257',
      sidebar: '#990f48', sidebarTop: '#a6144f', sidebarText: '#ffffff', sidebarTextMuted: '#ffeaf2',
      sidebarHover: 'rgba(255, 255, 255, 0.1)', sidebarSelected: 'rgba(255, 255, 255, 0.18)',
      sidebarBadge: '#8ff5dd', sidebarBadgeText: '#1a1a1a', sidebarFocus: '#8ff5dd',
    },
    sidebarPattern: { kind: 'stripes', ink: '#ffffff', alpha: 0.07, size: 14 },
    shape: { panelRadius: 24, itemRadius: 999, avatar: 'circle', gap: 10, panelShadow: '0 10px 30px rgba(194, 24, 91, 0.18)' },
  },
  {
    id: '18',
    name: '黒と金',
    designer: '高級ブランドのアートディレクター',
    aim: '黒と白に金を細く。色数を絞り、細い線と明朝の見出しで格を出す。リッチさを色ではなく抑制で作る案',
    caution: '金は白の上では文字に使えないので、文字用は暗い金（#6b520f）にした',
    tokens: {
      bg: '#ffffff', surface: '#f7f5f0', text: '#141414', textMuted: '#5a5750', border: '#e5e0d3',
      hover: '#faf8f3', selected: '#f1ede3', brand: '#141414', onBrand: '#d4b35a', accent: '#6b520f',
      sidebar: '#0e0e0e', sidebarTop: '#161616', sidebarText: '#f3efe6', sidebarTextMuted: '#b3ad9f',
      sidebarHover: '#1c1c1c', sidebarSelected: '#262626',
      sidebarBadge: '#d4b35a', sidebarBadgeText: '#0e0e0e', sidebarFocus: '#d4b35a',
    },
    shape: { panelRadius: 0, itemRadius: 0, avatar: 'circle', gap: 1, panelBorder: '1px solid #d4b35a' },
    headFont: 'serif',
  },
  {
    id: '19',
    name: '押し出しのソフト UI',
    designer: 'ニューモーフィズムの UI デザイナー',
    aim: '全部が同じ灰色の粘土から押し出されたような面。影だけで形を作る。触りたくなる柔らかさ',
    caution: '部品の境目が影だけになるので、弱視の人には形が分かりにくい（WCAG の数字は満たすが注意）',
    tokens: {
      bg: '#e6e9ef', surface: '#dde1e8', text: '#2d3340', textMuted: '#525a6a', border: '#d3d8e1',
      hover: '#e0e4eb', selected: '#d8dde5', brand: '#4f5bd5', onBrand: '#ffffff', accent: '#3d48b5',
      sidebar: '#e6e9ef', sidebarTop: '#e6e9ef', sidebarText: '#2d3340', sidebarTextMuted: '#525a6a',
      sidebarHover: '#dde1e8', sidebarSelected: '#d3d8e1',
      sidebarBadge: '#4f5bd5', sidebarBadgeText: '#ffffff', sidebarFocus: '#4f5bd5',
      avatars: ['#f3c6c3', '#ecd6a6', '#bfe3c3', '#a6e3e5', '#c3d9f7', '#ebcdf6'], avatarText: '#2d3340',
    },
    shape: {
      panelRadius: 24, itemRadius: 12, avatar: 'circle', gap: 14,
      panelBorder: '1px solid #c9cfd9',
      panelShadow: '9px 9px 18px #b8bec9, -9px -9px 18px #ffffff',
    },
  },
  {
    id: '20',
    name: 'リソグラフの刷り',
    designer: 'リソグラフ（孔版印刷）を使うイラストレーター',
    aim: '刷り色の青と蛍光ピンク、網点（ハーフトーン）、紙の地。印刷物のような手触りで、画面らしさを消す',
    caution: '蛍光ピンクは画面では出せないので近い濃いピンク。網点は 14%',
    tokens: {
      bg: '#f6f1e7', surface: '#eee7da', text: '#1f2340', textMuted: '#535569', border: '#ddd5c5',
      hover: '#f0eadd', selected: '#e8e0d0', brand: '#c8187a', onBrand: '#ffffff', accent: '#b0156b',
      sidebar: '#2541b8', sidebarTop: '#2a47c0', sidebarText: '#ffffff', sidebarTextMuted: '#e8ecff',
      sidebarHover: 'rgba(255, 255, 255, 0.1)', sidebarSelected: 'rgba(255, 255, 255, 0.18)',
      sidebarBadge: '#ffe34d', sidebarBadgeText: '#1a1a1a', sidebarFocus: '#ffe34d',
    },
    sidebarPattern: { kind: 'halftone', ink: '#ff48b0', alpha: 0.14, size: 10 },
    mainPattern: { kind: 'washi', ink: '#7a6a50', alpha: 0.05, size: 200 },
    shape: { panelRadius: 8, itemRadius: 6, avatar: 'circle', gap: 8, panelShadow: '4px 4px 0 rgba(200, 24, 122, 0.35)' },
  },
]

// ?look= の値を作風に直す。01〜20 だけ。知らない値・指定なしは作風なし（今の見本のまま）
export function pickLook(value: string | null): Look | undefined {
  return looks.find((l) => l.id === value)
}

// 線が交わる所は重なって濃くなる。最も濃い所の濃さ
function worstAlpha(p: Pattern): number {
  const a = p.alpha
  if (p.kind === 'grid' || p.kind === 'linen' || p.kind === 'checker') return 1 - (1 - a) ** 2
  if (p.kind === 'blueprint') return 1 - (1 - a) ** 2 * (1 - a / 2) ** 2
  return a
}

// サイドバーで文字が乗りうる地（不透明の色）。地そのもの・グラデーションの各点・模様の最も濃い所
function sidebarBases(l: Look): string[] {
  const t = l.tokens
  const base = l.frameColors ?? [t.sidebar, t.sidebarTop]
  const p = l.sidebarPattern
  return p ? [...base, ...base.map((b) => over(p.ink, worstAlpha(p), b))] : base
}

function mainBases(l: Look): string[] {
  const t = l.tokens
  const glass = l.glass
  const base = glass ? [t.bg, ...(l.frameColors ?? []).map((c) => over(glass.veil, glass.alpha, c))] : [t.bg]
  const p = l.mainPattern
  const patterned = p ? base.map((b) => over(p.ink, worstAlpha(p), b)) : []
  // 方眼ノートの余白線は本文の左の余白（10px の位置。文字・ボタンは 20px より右）に引くので、地に含めない
  return [...base, ...patterned]
}

export type Check = { label: string; ratio: number; min: number }

// 文字は 4.5、文字でない部品（ボタンの面・バッジ・選択の目印）は 3。複数の地があるときは最も低い値
export function checkLook(l: Look): Check[] {
  const t = l.tokens
  const worst = (fg: string, grounds: string[]) => Math.min(...grounds.map((g) => contrast(onGround(fg, g), g)))
  const mains = mainBases(l)
  const mainAll = [...mains, ...mains.map((g) => onGround(t.hover, g)), ...mains.map((g) => onGround(t.selected, g)), solid(t.surface, t.bg)]
  const sides = sidebarBases(l)
  const sideHover = [...sides, ...sides.map((g) => onGround(t.sidebarHover, g))]
  const sideAll = [...sideHover, ...sides.map((g) => onGround(t.sidebarSelected, g))]
  const mentionBg = over(t.brand, 0.16, t.bg)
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

// 模様を CSS の背景にする（同じ ink・alpha をテストでも使う）
function svgUrl(svg: string): string {
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}

export function patternCss(p: Pattern): string {
  const c = rgbaOf(p.ink, p.alpha)
  const s = p.size
  switch (p.kind) {
    case 'dots':
      return `radial-gradient(circle, ${c} 1.2px, transparent 1.6px) 0 0 / ${s}px ${s}px`
    case 'halftone':
      return `radial-gradient(circle, ${c} 28%, transparent 30%) 0 0 / ${s}px ${s}px, radial-gradient(circle, ${c} 28%, transparent 30%) ${s / 2}px ${s / 2}px / ${s}px ${s}px`
    case 'grid':
      return `linear-gradient(${c} 1px, transparent 1px) 0 0 / ${s}px ${s}px, linear-gradient(90deg, ${c} 1px, transparent 1px) 0 0 / ${s}px ${s}px`
    case 'blueprint': {
      const minor = rgbaOf(p.ink, p.alpha / 2)
      const big = s * 5
      return [
        `linear-gradient(${c} 1px, transparent 1px) 0 0 / ${big}px ${big}px`,
        `linear-gradient(90deg, ${c} 1px, transparent 1px) 0 0 / ${big}px ${big}px`,
        `linear-gradient(${minor} 1px, transparent 1px) 0 0 / ${s}px ${s}px`,
        `linear-gradient(90deg, ${minor} 1px, transparent 1px) 0 0 / ${s}px ${s}px`,
      ].join(', ')
    }
    case 'stripes':
      return `repeating-linear-gradient(135deg, ${c} 0 ${s}px, transparent ${s}px ${s * 2}px)`
    case 'linen':
      return `repeating-linear-gradient(45deg, ${c} 0 1px, transparent 1px ${s}px), repeating-linear-gradient(-45deg, ${c} 0 1px, transparent 1px ${s}px)`
    case 'checker':
      return `conic-gradient(${c} 25%, transparent 0 50%, ${c} 0 75%, transparent 0) 0 0 / ${s}px ${s}px`
    case 'scan':
      return `repeating-linear-gradient(0deg, ${c} 0 1px, transparent 1px ${s}px)`
    case 'topo':
      // 同心円は 1 組だけ（2 組にすると交わる所が 2 倍の濃さになる）
      return `repeating-radial-gradient(ellipse 120% 80% at 15% 25%, transparent 0 ${s / 8}px, ${c} ${s / 8}px ${s / 8 + 1.5}px)`
    case 'stars':
      return [
        `radial-gradient(1px 1px at 20px 30px, ${c}, transparent)`,
        `radial-gradient(1.5px 1.5px at 80px 70px, ${c}, transparent)`,
        `radial-gradient(1px 1px at 50px 100px, ${c}, transparent)`,
        `radial-gradient(1px 1px at 100px 15px, ${c}, transparent)`,
      ]
        .map((g) => `${g} 0 0 / ${s}px ${s}px`)
        .join(', ')
    case 'seigaiha': {
      const r = s / 2
      const arcs = [r, r * 0.72, r * 0.44]
        .map((rr) => `M${r - rr} ${r} a${rr} ${rr} 0 0 1 ${rr * 2} 0`)
        .join(' ')
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${s}' height='${r}'><g fill='none' stroke='${p.ink}' stroke-opacity='${p.alpha}' stroke-width='1.5'><path d='${arcs}'/></g></svg>`
      return `${svgUrl(svg)} 0 0 / ${s}px ${r}px, ${svgUrl(svg)} ${r}px ${r / 2}px / ${s}px ${r}px`
    }
    case 'asanoha': {
      const h = s / 2
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${s}' height='${s}'><g stroke='${p.ink}' stroke-opacity='${p.alpha}' stroke-width='1' fill='none'><path d='M${h} 0 L${h} ${s} M0 ${h} L${s} ${h} M0 0 L${s} ${s} M${s} 0 L0 ${s} M${h} ${h} L${h / 2} 0 M${h} ${h} L${s - h / 2} 0 M${h} ${h} L${h / 2} ${s} M${h} ${h} L${s - h / 2} ${s}'/></g></svg>`
      return `${svgUrl(svg)} 0 0 / ${s}px ${s}px`
    }
    case 'squiggle': {
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${s}' height='${s}'><path d='M4 ${s * 0.3} q6 -8 12 0 t12 0 t12 0' fill='none' stroke='${p.ink}' stroke-opacity='${p.alpha}' stroke-width='2.5' stroke-linecap='round'/><circle cx='${s * 0.75}' cy='${s * 0.75}' r='3' fill='${p.ink}' fill-opacity='${p.alpha}'/></svg>`
      return `${svgUrl(svg)} 0 0 / ${s}px ${s}px`
    }
    case 'washi': {
      // 繊維のかすれ（feTurbulence のノイズを ink の色にし、濃さの上限を alpha にする）
      // 濃さ＝flood-opacity（alpha）× ノイズ（0〜1）なので、上限は alpha
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${s}' height='${s}'><filter id='n' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='0.9 0.04' numOctaves='2' seed='7' stitchTiles='stitch' result='t'/><feColorMatrix in='t' values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 2.2 -1' result='a'/><feFlood flood-color='${p.ink}' flood-opacity='${p.alpha}'/><feComposite in2='a' operator='in'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>`
      return `${svgUrl(svg)} 0 0 / ${s}px ${s}px`
    }
  }
}
