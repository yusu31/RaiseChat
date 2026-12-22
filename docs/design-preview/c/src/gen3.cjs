// ② ワークスペースの切り替えの作り直し 3 案（docs/design-preview/c/workspace.html）。node gen3.cjs <出力先>
const fs = require('fs')
const path = require('path')
const React = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
const Boring = require('boring-avatars').default

const out = process.argv[2]
const icon = (n, cls = 'ic') =>
  fs
    .readFileSync(path.join(__dirname, 'node_modules/lucide-static/icons', n + '.svg'), 'utf8')
    .replace(/<!--.*?-->/gs, '')
    .replace('<svg', `<svg class="${cls}" aria-hidden="true"`)
    .replace(/\s(width|height)="24"/g, '')
const hash = (s) => {
  let h = 0
  for (const c of s) h = (h * 31 + c.codePointAt(0)) >>> 0
  return h
}
const orb = (name, size = 32) =>
  renderToStaticMarkup(
    React.createElement(Boring, {
      name,
      variant: 'marble',
      size,
      colors: ['#010d16', '#0f3a50', '#69caff', '#93e4bf', '#b9a7ff'],
    }),
  )

const wss = [
  { n: 'テストスペース', role: 'オーナー', on: true, k: '1' },
  { n: 'やほ', role: 'メンバー', unread: 3, k: '2' },
  { n: '陸上部', role: 'メンバー', k: '3' },
]
// W3: 名前から決まる線のアイコンと色（DB は変えない）
const picks = ['rocket', 'leaf', 'flame', 'mountain', 'sparkles', 'compass', 'coffee', 'music']
const hues = ['#69caff', '#93e4bf', '#f9c46b', '#f597b6', '#b9a7ff']
const pict = (n) => ({ ic: picks[hash(n) % picks.length], c: hues[hash(n + '#') % hues.length] })

const sideRest = `<h4>チャンネル</h4>
  <div class="it on">${icon('hash')}連絡</div><div class="it">${icon('lock')}秘密</div>
  <div class="it">${icon('compass')}公開チャンネルを探す</div><h4>DM</h4><div class="it">鈴木</div>`

// ---------- W1 燐光の玉＋開くメニュー
const w1trigger = `<button class="trig w1">
  <span class="orb">${orb(wss[0].n)}</span><span class="tn"><b>${wss[0].n}</b><small>オーナー</small></span>${icon('chevrons-up-down', 'ic mu')}</button>`
const w1menu = `<div class="pop">
  <p class="ph">ワークスペース</p>
  ${wss
    .map(
      (w) => `<div class="row ${w.on ? 'on' : ''}"><span class="orb sm">${orb(w.n, 24)}</span><span class="tn"><b>${w.n}</b><small>${w.role}</small></span>${
        w.unread ? `<i class="badge">${w.unread}</i>` : ''
      }${w.on ? icon('check', 'ic ck') : `<kbd>Alt ${w.k}</kbd>`}</div>`,
    )
    .join('')}
  <hr><div class="row add">${icon('plus', 'ic')}<span>ワークスペースを作る</span></div></div>`

// ---------- W2 探せるメニュー
const w2menu = `<div class="pop cmd">
  <div class="search">${icon('search', 'ic mu')}<span class="ph2">ワークスペースを探す…</span><kbd>Ctrl K</kbd></div>
  <p class="ph">いま</p>
  <div class="row on"><span class="orb sm">${orb(wss[0].n, 24)}</span><span class="tn"><b>${wss[0].n}</b><small>オーナー・チャンネル 2</small></span>${icon('check', 'ic ck')}</div>
  <p class="ph">ほか</p>
  ${wss
    .slice(1)
    .map(
      (w, i) => `<div class="row ${i === 0 ? 'hov' : ''}"><span class="orb sm">${orb(w.n, 24)}</span><span class="tn"><b>${w.n}</b><small>${w.role}</small></span>${
        w.unread ? `<i class="badge">${w.unread}</i>` : ''
      }<kbd>Alt ${w.k}</kbd></div>`,
    )
    .join('')}
  <p class="ph">操作</p>
  <div class="row act">${icon('plus', 'ic')}<span>ワークスペースを作る</span></div></div>`

// ---------- W3 線の絵＋色
const p0 = pict(wss[0].n)
const w3trigger = `<button class="trig w3" style="--c:${p0.c}">
  <span class="pic on">${icon(p0.ic, 'ic')}</span><span class="tn"><b>${wss[0].n}</b><small>オーナー</small></span>${icon('chevrons-up-down', 'ic mu')}</button>`
const w3menu = `<div class="pop">
  <p class="ph">ワークスペース</p>
  ${wss
    .map((w) => {
      const p = pict(w.n)
      return `<div class="row ${w.on ? 'on' : ''}" style="--c:${p.c}"><span class="pic ${w.on ? 'on' : ''}">${icon(p.ic, 'ic')}</span><span class="tn"><b>${w.n}</b><small>${w.role}</small></span>${
        w.unread ? `<i class="badge">${w.unread}</i>` : ''
      }${w.on ? icon('check', 'ic ck') : ''}</div>`
    })
    .join('')}
  <hr><div class="row add">${icon('plus', 'ic')}<span>ワークスペースを作る</span></div></div>`

const shell = (trigger, menu, edge = '') => `<div class="pair">
  <div><p class="lbl">閉じているとき</p><div class="shell" ${edge}><div class="side">${trigger}${sideRest}</div></div></div>
  <div><p class="lbl">押したとき</p><div class="shell" ${edge}><div class="side">${trigger}<div class="dim">${sideRest}</div>${menu}</div></div></div></div>`

const scoreTable = (rows) =>
  `<table><thead><tr><th>案</th><th>見分け 20</th><th>初めて 20</th><th>作風 20</th><th>面白み 30</th><th>軽さ・ライセンス 10</th><th>点</th></tr></thead><tbody>${rows
    .map((r) => `<tr>${r.map((c, i) => `<td${i === 6 ? ' class="pt"' : ''}>${c}</td>`).join('')}</tr>`)
    .join('')}</tbody></table>`

const html = `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><title>② ワークスペースの切り替え（作り直し）</title>
<link rel="stylesheet" href="../../../frontend/node_modules/@fontsource/zen-kaku-gothic-new/400.css">
<link rel="stylesheet" href="../../../frontend/node_modules/@fontsource/zen-kaku-gothic-new/700.css">
<link rel="stylesheet" href="../../../frontend/node_modules/@fontsource/ibm-plex-mono/400.css">
<style>
:root{--bg:#050f15;--sf:#0a1820;--tx:#d9effd;--mu:#96b6ca;--bd:#192e3a;--br:#69caff;--onbr:#010d16;--sb:#01060a;--code:#93e4bf;--ease:cubic-bezier(.33,0,.67,1)}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--tx);font:15px/22px 'Zen Kaku Gothic New',system-ui,sans-serif;padding:32px}
h1{font:700 24px/32px 'IBM Plex Mono','Zen Kaku Gothic New',monospace;margin:0 0 4px}h2{font-size:18px;margin:40px 0 4px;border-left:3px solid var(--br);padding-left:10px}
h2 small{font:600 14px 'IBM Plex Mono';color:var(--br);margin-left:8px}.lead,.sub,.lbl{color:var(--mu);font-size:13px;margin:4px 0 10px}
.ic{width:16px;height:16px;flex:none}.ic.mu{color:var(--mu);margin-left:auto}.ic.ck{color:var(--br);margin-left:auto}
.pair{display:grid;grid-template-columns:repeat(2,300px);gap:24px}
.shell{height:400px;background:var(--sb);border-radius:10px;border:1px solid var(--bd);overflow:hidden;position:relative}
.shell[data-edge]::before{content:'';position:absolute;inset:0 0 auto;height:2px;background:linear-gradient(90deg,transparent,var(--edge) 30%,var(--edge) 70%,transparent);box-shadow:0 0 12px var(--edge)}
.side{padding:10px;font-size:14px;position:relative;height:100%}.side h4{color:#8db1c6;font-size:12px;margin:14px 0 4px}
.it{display:flex;gap:8px;align-items:center;padding:5px 8px;border-radius:6px;color:#d0edff}.it.on{background:rgba(255,255,255,.09);box-shadow:inset 2px 0 var(--br)}
.dim{opacity:.35}
.trig{all:unset;box-sizing:border-box;width:100%;display:flex;align-items:center;gap:10px;padding:8px;border-radius:10px;cursor:pointer;border:1px solid transparent;transition:background .2s var(--ease),border-color .2s var(--ease)}
.trig:hover{background:rgba(255,255,255,.05);border-color:var(--bd)}
.tn{display:flex;flex-direction:column;min-width:0;line-height:18px}.tn b{font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tn small{font-size:11px;color:var(--mu)}
.orb{width:32px;height:32px;border-radius:50%;display:grid;flex:none;position:relative;box-shadow:0 0 0 1px rgba(105,202,255,.35),0 0 14px rgba(105,202,255,.35)}
.orb svg{border-radius:50%}.orb::after{content:'';position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle at 35% 30%,rgba(255,255,255,.35),transparent 45%)}
.trig .orb{animation:breathe 4s var(--ease) infinite}@keyframes breathe{50%{box-shadow:0 0 0 1px rgba(105,202,255,.5),0 0 22px rgba(105,202,255,.55)}}
.orb.sm{width:24px;height:24px;box-shadow:0 0 0 1px rgba(105,202,255,.25)}
.pop{position:absolute;left:10px;right:10px;top:62px;background:rgba(10,24,32,.82);backdrop-filter:blur(14px);border:1px solid #23404f;border-radius:12px;padding:6px;
  box-shadow:0 1px 0 rgba(255,255,255,.04) inset,0 12px 40px rgba(0,0,0,.55),0 0 0 1px rgba(0,0,0,.4);transform-origin:top center;animation:open .18s var(--ease) both}
@keyframes open{from{opacity:0;transform:scale(.96) translateY(-4px)}}
.ph{font-size:11px;color:var(--mu);margin:6px 8px 4px;letter-spacing:.04em}
.row{display:flex;align-items:center;gap:10px;padding:7px 8px;border-radius:8px;position:relative;transition:background .15s var(--ease)}
.row:hover,.row.hov{background:rgba(105,202,255,.07)}
.row.on{background:rgba(105,202,255,.1)}.row.on::before{content:'';position:absolute;left:-6px;top:8px;bottom:8px;width:3px;border-radius:0 3px 3px 0;background:var(--br);box-shadow:0 0 10px var(--br)}
kbd{margin-left:auto;font:11px 'IBM Plex Mono';color:var(--mu);border:1px solid var(--bd);border-radius:4px;padding:0 5px}
.badge{font-style:normal;font:700 11px 'IBM Plex Mono';background:var(--br);color:var(--onbr);border-radius:999px;padding:0 6px;margin-left:auto}.badge+kbd{margin-left:6px}
.pop hr{border:0;border-top:1px solid var(--bd);margin:6px 2px}
.row.add{color:var(--code);border:1px dashed #2f5a52;margin-top:2px}.row.add:hover{border-style:solid;background:rgba(147,228,191,.07)}
.row.act{color:var(--code)}
.search{display:flex;align-items:center;gap:8px;padding:8px;border-bottom:1px solid var(--bd);margin:-6px -6px 4px}.search .ic.mu{margin:0}.ph2{color:var(--mu);font-size:13px}.search kbd{margin-left:auto}
.pic{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;flex:none;color:var(--c);border:1.5px solid color-mix(in oklab,var(--c) 60%,transparent);transition:all .2s var(--ease)}
.pic.on{background:var(--c);color:var(--onbr);border-color:var(--c);box-shadow:0 0 16px color-mix(in oklab,var(--c) 55%,transparent)}
.row .pic{width:26px;height:26px}.row .pic .ic{width:14px;height:14px}
table{border-collapse:collapse;margin-top:16px;font-size:13px;max-width:900px;width:100%}th,td{border:1px solid var(--bd);padding:6px 8px;text-align:left}th{background:var(--sf);color:var(--mu);font-weight:400}td.pt{font:700 14px 'IBM Plex Mono';color:var(--br)}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
</style></head><body>
<h1>② ワークスペースの切り替え（作り直し）</h1>
<p class="lead">調べ直し（2026-12-22）の共通の型＝「今いる所（押す所）」「一覧（開くメニュー）」「区切り線の下の＋作る」の 3 層に分ける。頭文字の四角は使わない。どの案も名前を必ず文字で出す（色だけに頼らない）。DB は変えない（顔は名前から自動で決める）。</p>

<h2>W1：燐光の玉＋開くメニュー<small>92</small></h2>
<p class="sub">顔は名前から作るグラデーションの玉（boring-avatars・marble・MIT。色はアプリの空色・緑・紫に絞る）。押す所の玉はゆっくり光る。開くときは 180ms で少し拡大しながら出る。半透明の地にぼかしと長い影。いまの行はチェック＋左の光の縁。作るは点線の緑</p>
${shell(w1trigger, w1menu)}

<h2>W2：探せるメニュー（コマンドメニュー型）<small>80</small></h2>
<p class="sub">W1 と同じ玉。開くと検索の欄が先頭。「いま」「ほか」「操作」の見出しで 3 つを言葉で分ける。数が増えても探せる。Alt＋数字ですぐ切り替え</p>
${shell(w1trigger, w2menu)}

<h2>W3：線の絵＋色<small>86</small></h2>
<p class="sub">名前から決まる線のアイコン（lucide）と色。いまの物だけ塗りで光る。切り替えると、その色がサイドバーの上の縁に流れる（Arc の Spaces の考え方）。③で決めた線のピクトグラムと絵の言葉がそろう</p>
${shell(w3trigger, w3menu, `data-edge style="--edge:${p0.c}"`)}

${scoreTable([
  ['W1：燐光の玉＋開くメニュー', 4, 5, 5, 5, 3, 92],
  ['W2：探せるメニュー', 4, 4, 4, 4, 4, 80],
  ['W3：線の絵＋色', 5, 4, 4, 4, 5, 86],
  ['（前回・不採用）D・E 頭文字の四角の列', '—', '—', '—', '—', '—', '本人が却下'],
])}
<p class="lead">出典: 調査（2026-12-22）SaaSFrame「Workspace Switcher」・screensdesign の切り替えの UX の記事・Arc の Spaces（TidBITS・Arc ヘルプ）。shadcn の TeamSwitcher・Linear・Notion の中身は一次情報を取れていない（推測）。部品: boring-avatars 2.0.4（MIT）・lucide-static 1.94.0（ISC）。</p>
</body></html>`
fs.writeFileSync(out, html)
console.log('wrote', out, html.length)
