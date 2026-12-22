// 目で追う見本（eyes.html）と ② の直し（workspace-2.html）。node gen4.cjs <出力フォルダ>
const fs = require('fs')
const path = require('path')
const React = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
const Boring = require('boring-avatars').default
const { createAvatar } = require('@dicebear/core')
const col = require('@dicebear/collection')

const dir = process.argv[2]
const bright = ['69caff', '93e4bf', 'f9c46b', 'f597b6', 'b9a7ff', '8ed5fe']
const hash = (s) => {
  let h = 0
  for (const c of s) h = (h * 31 + c.codePointAt(0)) >>> 0
  return h
}
const icon = (n, cls = 'ic') =>
  fs
    .readFileSync(path.join(__dirname, 'node_modules/lucide-static/icons', n + '.svg'), 'utf8')
    .replace(/<!--.*?-->/gs, '')
    .replace('<svg', `<svg class="${cls}" aria-hidden="true"`)
    .replace(/\s(width|height)="24"/g, '')
const fonts = `<link rel="stylesheet" href="../../../frontend/node_modules/@fontsource/zen-kaku-gothic-new/400.css">
<link rel="stylesheet" href="../../../frontend/node_modules/@fontsource/zen-kaku-gothic-new/700.css">
<link rel="stylesheet" href="../../../frontend/node_modules/@fontsource/ibm-plex-mono/400.css">`
const base = `:root{--bg:#050f15;--sf:#0a1820;--tx:#d9effd;--mu:#96b6ca;--bd:#192e3a;--br:#69caff;--onbr:#010d16;--sb:#01060a;--code:#93e4bf;--ease:cubic-bezier(.33,0,.67,1)}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--tx);font:15px/22px 'Zen Kaku Gothic New',system-ui,sans-serif;padding:32px}
h1{font:700 24px/32px 'IBM Plex Mono','Zen Kaku Gothic New',monospace;margin:0 0 4px}h2{font-size:18px;margin:36px 0 4px;border-left:3px solid var(--br);padding-left:10px}
h2 small{font:600 14px 'IBM Plex Mono';color:var(--br);margin-left:8px}.lead,.sub,.lbl{color:var(--mu);font-size:13px;margin:4px 0 10px}
.ic{width:16px;height:16px;flex:none}
table{border-collapse:collapse;margin-top:16px;font-size:13px;max-width:900px;width:100%}th,td{border:1px solid var(--bd);padding:6px 8px;text-align:left}th{background:var(--sf);color:var(--mu);font-weight:400}td.pt{font:700 14px 'IBM Plex Mono';color:var(--br)}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}`

// ---------- 目で追う（B-1 燐光の生き物を、顔のまとまりだけ動かす）
function lookingSvg(id) {
  const s = createAvatar(col.thumbs, { seed: id, backgroundColor: ['transparent'], shapeColor: [bright[hash(id) % 6]], scale: 90 }).toString()
  // 顔のまとまり（translate(29 33) の中身）を .look で包む。JS がこれを動かす
  return s.replace(/<metadata>.*?<\/metadata>/s, '').replace('<g transform="translate(29 33)">', '<g transform="translate(29 33)"><g class="look">').replace(/<\/g><\/g><\/g><\/g><\/svg>$/, '</g></g></g></g></g></svg>')
}
const eyes = `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>① 目で追う（プロフィール）</title>${fonts}
<style>${base}
.prof{max-width:560px;background:var(--sf);border:1px solid var(--bd);border-radius:12px;padding:24px;display:flex;gap:24px;align-items:center;touch-action:none}
.big{--glow:#${bright[hash('sato1221') % 6]};width:128px;height:128px;border-radius:50%;flex:none;position:relative;background:radial-gradient(circle at 50% 60%,color-mix(in oklab,var(--glow) 30%,transparent),transparent 70%);filter:drop-shadow(0 0 14px color-mix(in oklab,var(--glow) 45%,transparent))}
.big svg{width:100%;height:100%;border-radius:50%;overflow:hidden}.look{transition:transform .12s var(--ease)}
.ini{position:absolute;right:2px;bottom:2px;width:40px;height:40px;border-radius:999px;background:var(--bg);border:2px solid var(--sf);font:700 18px/1 'Zen Kaku Gothic New';display:grid;place-items:center}
.f{display:grid;gap:4px}.f b{font-size:18px}.f span{color:var(--mu);font-size:13px}
.row{display:flex;gap:16px;margin-top:20px;flex-wrap:wrap}.small{width:36px;height:36px;border-radius:50%}
ul{color:var(--mu);font-size:13px;max-width:680px}
</style></head><body>
<h1>① B-1 燐光：プロフィールだけ目で追う</h1>
<p class="lead">マウスを動かす（スマホなら画面に触れて動かす）と、キャラの顔がそちらを向く。顔のまとまりだけを最大 12 だけ（絵の大きさ 100 のうち）ずらしている。</p>
<div class="prof" id="prof"><div class="big" id="big">${lookingSvg('sato1221')}<b class="ini">佐</b></div>
<div class="f"><b>佐藤</b><span>sato1221</span><span>アバターは未設定（キャラはログイン ID から自動）</span></div></div>
<p class="lbl">ほかの画面（メッセージ・DM など）では動かさない</p>
<ul><li>パソコン: 画面のどこでもマウスの方向を向く。マウスが画面の外に出たら正面に戻る</li>
<li>スマホ: 触れている間だけ指の方向を向く。指を離すと 0.4 秒で正面に戻る（触れていないと指の位置は分からないため）</li>
<li>「動きを減らす」設定のときは動かさない。読み上げには関係しない（飾り）</li></ul>
<script>
const big=document.getElementById('big'),look=big.querySelector('.look');
const still=matchMedia('(prefers-reduced-motion: reduce)');
let back;
function aim(x,y){if(still.matches)return;const r=big.getBoundingClientRect();const dx=x-(r.left+r.width/2),dy=y-(r.top+r.height/2);
 const d=Math.hypot(dx,dy)||1,k=Math.min(1,d/300),m=12;look.setAttribute('transform','translate('+(dx/d*k*m).toFixed(2)+' '+(dy/d*k*m).toFixed(2)+')');clearTimeout(back)}
function home(delay){clearTimeout(back);back=setTimeout(()=>look.setAttribute('transform','translate(0 0)'),delay)}
addEventListener('pointermove',e=>aim(e.clientX,e.clientY));
addEventListener('pointerdown',e=>aim(e.clientX,e.clientY));
addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')home(400)});
document.addEventListener('pointerleave',()=>home(0));document.documentElement.addEventListener('mouseleave',()=>home(0));
</script></body></html>`
fs.writeFileSync(path.join(dir, 'eyes.html'), eyes)

// ---------- ② の直し
const wss = [
  { n: 'テストスペース', role: 'オーナー', on: true },
  { n: 'やほ', role: 'メンバー', unread: 3 },
  { n: '陸上部', role: 'メンバー' },
]
const orb = (name, size) =>
  renderToStaticMarkup(React.createElement(Boring, { name, variant: 'marble', size, colors: ['#010d16', '#06283a', '#0f4a66', '#69caff', '#c6ecff'] }))
const glyphs = ['hexagon', 'triangle', 'diamond', 'pentagon', 'octagon', 'circle-dot', 'orbit', 'asterisk']
const hues = ['#69caff', '#93e4bf', '#f9c46b', '#f597b6', '#b9a7ff']
const gly = (n) => ({ ic: glyphs[hash(n) % glyphs.length], c: hues[hash(n + '#') % hues.length] })
const sideRest = `<h4>チャンネル</h4><div class="it on">${icon('hash')}連絡</div><div class="it">${icon('lock')}秘密</div><div class="it">${icon('compass')}公開チャンネルを探す</div><h4>DM</h4><div class="it">鈴木</div>`
const face = (kind, w, sm) => {
  if (kind === 'orb') return `<span class="orb ${sm ? 'sm' : ''}">${orb(w.n, sm ? 24 : 32)}</span>`
  const g = gly(w.n)
  return `<span class="pic ${w.on ? 'on' : ''} ${sm ? 'sm' : ''}" style="--c:${g.c}">${icon(g.ic, 'ic')}</span>`
}
const trig = (kind) => `<button class="trig">${face(kind, wss[0])}<span class="tn"><b>${wss[0].n}</b><small>オーナー</small></span>${icon('chevrons-up-down', 'ic mu')}</button>`
const menu = (kind) => `<div class="pop"><p class="ph">ワークスペース</p>${wss
  .map((w) => `<div class="row ${w.on ? 'on' : ''}">${face(kind, w, true)}<span class="tn"><b>${w.n}</b><small>${w.role}</small></span>${w.unread ? `<i class="badge">${w.unread}</i>` : ''}${w.on ? icon('check', 'ic ck') : ''}</div>`)
  .join('')}<hr><div class="row add">${icon('plus', 'ic')}<span>ワークスペースを作る</span></div></div>`
const pair = (kind) => {
  const edge = kind === 'pic' ? `data-edge style="--edge:${gly(wss[0].n).c}"` : ''
  return `<div class="pair"><div><p class="lbl">閉じているとき</p><div class="shell" ${edge}><div class="side">${trig(kind)}${sideRest}</div></div></div>
  <div><p class="lbl">押したとき</p><div class="shell" ${edge}><div class="side">${trig(kind)}<div class="dim">${sideRest}</div>${menu(kind)}</div></div></div></div>`
}
const ws2 = `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><title>② ワークスペースの切り替え（直し）</title>${fonts}
<style>${base}
.ic.mu{color:var(--mu);margin-left:auto}.ic.ck{color:var(--br);margin-left:auto}
.pair{display:grid;grid-template-columns:repeat(2,300px);gap:24px}
.shell{height:360px;background:var(--sb);border-radius:10px;border:1px solid var(--bd);overflow:hidden;position:relative}
.shell[data-edge]::before{content:'';position:absolute;inset:0 0 auto;height:2px;background:linear-gradient(90deg,transparent,var(--edge) 30%,var(--edge) 70%,transparent);box-shadow:0 0 12px var(--edge)}
.side{padding:10px;font-size:14px;position:relative;height:100%}.side h4{color:#8db1c6;font-size:12px;margin:14px 0 4px}
.it{display:flex;gap:8px;align-items:center;padding:5px 8px;border-radius:6px;color:#d0edff}.it.on{background:rgba(255,255,255,.09);box-shadow:inset 2px 0 var(--br)}.dim{opacity:.35}
.trig{all:unset;box-sizing:border-box;width:100%;display:flex;align-items:center;gap:10px;padding:8px;border-radius:10px;cursor:pointer;border:1px solid transparent;transition:background .2s var(--ease),border-color .2s var(--ease)}
.trig:hover{background:rgba(255,255,255,.05);border-color:var(--bd)}
.tn{display:flex;flex-direction:column;min-width:0;line-height:18px}.tn b{font-size:14px}.tn small{font-size:11px;color:var(--mu)}
.orb{width:32px;height:32px;border-radius:50%;display:grid;flex:none;box-shadow:0 0 0 1px rgba(105,202,255,.4),0 0 12px rgba(105,202,255,.25)}.orb svg{border-radius:50%}
.trig .orb{animation:breathe 4s var(--ease) infinite}@keyframes breathe{50%{box-shadow:0 0 0 1px rgba(105,202,255,.6),0 0 18px rgba(105,202,255,.45)}}
.orb.sm{width:24px;height:24px;box-shadow:0 0 0 1px rgba(105,202,255,.3)}
.pic{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;flex:none;color:var(--c);border:1.5px solid color-mix(in oklab,var(--c) 60%,transparent)}
.pic.on{background:var(--c);color:var(--onbr);border-color:var(--c);box-shadow:0 0 16px color-mix(in oklab,var(--c) 55%,transparent)}.pic.sm{width:26px;height:26px}.pic.sm .ic{width:14px;height:14px}
.pop{position:absolute;left:10px;right:10px;top:62px;background:rgba(10,24,32,.82);backdrop-filter:blur(14px);border:1px solid #23404f;border-radius:12px;padding:6px;box-shadow:0 12px 40px rgba(0,0,0,.55);transform-origin:top center;animation:open .18s var(--ease) both}
@keyframes open{from{opacity:0;transform:scale(.96) translateY(-4px)}}
.ph{font-size:11px;color:var(--mu);margin:6px 8px 4px}
.row{display:flex;align-items:center;gap:10px;padding:7px 8px;border-radius:8px;position:relative}.row:hover{background:rgba(105,202,255,.07)}
.row.on{background:rgba(105,202,255,.1)}.row.on::before{content:'';position:absolute;left:-6px;top:8px;bottom:8px;width:3px;border-radius:0 3px 3px 0;background:var(--br);box-shadow:0 0 10px var(--br)}
.badge{font-style:normal;font:700 11px 'IBM Plex Mono';background:var(--br);color:var(--onbr);border-radius:999px;padding:0 6px;margin-left:auto}
.pop hr{border:0;border-top:1px solid var(--bd);margin:6px 2px}.row.add{color:var(--code);border:1px dashed #2f5a52;margin-top:2px}
</style></head><body>
<h1>② ワークスペースの切り替え（直し）</h1>
<p class="lead">本人の気がかり（2026-12-22）: W1 は全体の雰囲気と少し違う／W3 は名前と絵が自動で合うか難しい。メニューの形（押す所・開く一覧・区切り線の下の＋作る）は同じ。</p>
<h2>W1'：玉を空色の濃淡だけに<small>86</small></h2>
<p class="sub">前の W1 は紫・緑が混ざり、つやの光が乗って、ガラス玉の雰囲気だった。直しは、端末の燐光と同じ空色の 5 段だけで、つやを消した。光るのは縁だけ</p>${pair('orb')}
<h2>W3'：意味を持たない幾何の記号＋色<small>90</small></h2>
<p class="sub">前の W3 は「陸上部」にコーヒーなど、意味のある絵が名前と合わないことがあった。直しは、六角形・三角・菱形・五角形・八角形・中心の点・軌道・アスタリスクの 8 つの記号から名前で選ぶ（意味が無いので外れにならない）。色は 5 色。いまの物だけ塗りで光り、その色がサイドバーの上の縁に流れる</p>${pair('pic')}
<table><thead><tr><th>案</th><th>見分け 20</th><th>初めて 20</th><th>作風 20</th><th>面白み 30</th><th>軽さ・ライセンス 10</th><th>点</th></tr></thead><tbody>
<tr><td>W1（前）燐光の玉</td><td>4</td><td>5</td><td>3（本人の指摘で 5→3）</td><td>5</td><td>3</td><td class="pt">84</td></tr>
<tr><td>W1' 空色の濃淡の玉</td><td>4</td><td>5</td><td>5</td><td>4</td><td>3</td><td class="pt">86</td></tr>
<tr><td>W3（前）線の絵＋色</td><td>5</td><td>3（名前と合わない絵がある 4→3）</td><td>4</td><td>4</td><td>5</td><td class="pt">82</td></tr>
<tr><td>W3' 幾何の記号＋色</td><td>5</td><td>4</td><td>5</td><td>4</td><td>5</td><td class="pt">90</td></tr></tbody></table>
<p class="lead">W1' の玉は 2 つ以上並ぶと色の濃淡しか違わず、見分けは名前に頼る。W3' は形と色の 2 つで見分けられる（色覚の型に左右されにくい）。</p>
</body></html>`
fs.writeFileSync(path.join(dir, 'workspace-2.html'), ws2)
console.log('ok')
