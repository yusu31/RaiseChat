// ② オーナーが絵と色を選ぶ（docs/design-preview/c/workspace-3.html）。node gen5.cjs <出力フォルダ>
const fs = require('fs')
const path = require('path')
const dir = process.argv[2]
const icon = (n, cls = 'ic') =>
  fs
    .readFileSync(path.join(__dirname, 'node_modules/lucide-static/icons', n + '.svg'), 'utf8')
    .replace(/<!--.*?-->/gs, '')
    .replace('<svg', `<svg class="${cls}" aria-hidden="true"`)
    .replace(/\s(width|height)="24"/g, '')
// 選べる絵（24）: チームの用途でよくある物を、仕事・学び・運動・趣味・暮らしから
// 種類ごと（68）。名前は画面に出さず、読み上げとマウスを乗せたときだけ
const cats = [
  ['仕事', [['messages-square', '話す'], ['briefcase', '仕事'], ['code', '開発'], ['megaphone', '告知'], ['calendar', '予定'], ['users', 'チーム'], ['presentation', '発表'], ['chart-line', 'グラフ'], ['clipboard-list', 'タスク'], ['building-2', '会社'], ['handshake', '協力'], ['target', '目標']]],
  ['学び', [['book-open', '本'], ['graduation-cap', '学び'], ['flask-conical', '研究'], ['pencil', '書く'], ['library', '図書館'], ['brain', '考える'], ['lightbulb', 'アイデア'], ['notebook-pen', 'ノート']]],
  ['運動', [['trophy', '大会'], ['footprints', '走る'], ['dumbbell', '筋トレ'], ['bike', '自転車'], ['volleyball', 'ボール'], ['medal', 'メダル'], ['timer', 'タイム'], ['mountain', '山']]],
  ['趣味', [['music', '音楽'], ['gamepad-2', 'ゲーム'], ['palette', 'デザイン'], ['camera', '写真'], ['film', '映画'], ['headphones', '音'], ['guitar', 'ギター'], ['dices', 'ボードゲーム']]],
  ['暮らし', [['coffee', 'カフェ'], ['utensils', 'ごはん'], ['house', '家'], ['heart', '好き'], ['baby', '子ども'], ['dog', '犬'], ['cat', '猫'], ['shopping-cart', '買い物'], ['pizza', 'ピザ'], ['cake', 'お祝い']]],
  ['自然と旅', [['leaf', '葉'], ['sun', '晴れ'], ['moon', '月'], ['cloud', '雲'], ['flower-2', '花'], ['trees', '森'], ['waves', '海'], ['snowflake', '雪'], ['plane', '旅'], ['map-pin', '場所'], ['compass', '探検'], ['tent', 'キャンプ'], ['ship', '船'], ['car', '車']]],
  ['記号', [['rocket', 'ロケット'], ['sparkles', 'きらきら'], ['star', '星'], ['flag', '旗'], ['zap', '雷'], ['gem', '宝石'], ['shield', '盾'], ['anchor', '錨']]],
]
const pickable = cats.flatMap(([, l]) => l)
// 色（5）: 12h の空色と、同じ明るさの段の 4 色（地に 3:1 以上）
const hues = [['#69caff', '空'], ['#93e4bf', '若葉'], ['#f9c46b', '琥珀'], ['#f597b6', '桜'], ['#b9a7ff', '藤']]
const wss = [
  { n: 'テストスペース', role: 'オーナー', ic: 'messages-square', c: '#69caff', on: true },
  { n: 'やほ', role: 'メンバー', ic: 'coffee', c: '#f9c46b', unread: 3 },
  { n: '陸上部', role: 'メンバー', ic: 'footprints', c: '#93e4bf' },
]
const lamp = (w, sm) =>
  `<span class="lamp ${w.on ? 'on' : ''} ${sm ? 'sm' : ''}" style="--c:${w.c}">${icon(w.ic, 'ic')}</span>`
const sideRest = `<h4>チャンネル</h4><div class="it on">${icon('hash')}連絡</div><div class="it">${icon('lock')}秘密</div><div class="it">${icon('compass')}公開チャンネルを探す</div><h4>DM</h4><div class="it">鈴木</div>`
const trig = (w) => `<button class="trig">${lamp({ ...w, on: true })}<span class="tn"><b>${w.n}</b><small>${w.role}</small></span>${icon('chevrons-up-down', 'ic mu')}</button>`
const menu = (list, owner) => `<div class="pop"><p class="ph">ワークスペース</p>${list
  .map((w) => `<div class="row ${w.on ? 'on' : ''}">${lamp(w, true)}<span class="tn"><b>${w.n}</b><small>${w.role}</small></span>${w.unread ? `<i class="badge">${w.unread}</i>` : ''}${w.on ? icon('check', 'ic ck') : ''}</div>`)
  .join('')}<hr>${owner ? `<div class="row tool">${icon('palette', 'ic')}<span>このワークスペースの絵と色を変える</span></div>` : ''}<div class="row add">${icon('plus', 'ic')}<span>ワークスペースを作る</span></div></div>`

const dialog = `<div class="dlg">
  <h3>ワークスペースを作る</h3>
  <label class="fl">名前<span class="inp">陸上部<i class="caret"></i></span></label>
  <p class="fl">絵<small>${pickable.length} 個・あとからオーナーが変えられる</small></p>
  <div class="cats" role="tablist">${cats.map(([c], i) => `<button role="tab" class="cat ${c === '運動' ? 'sel' : ''}" data-cat="${i}">${c}</button>`).join('')}</div>
  ${cats
    .map(
      ([c, l], i) =>
        `<div class="grid24" data-panel="${i}" ${c === '運動' ? '' : 'hidden'}>${l
          .map(([n, lab]) => `<button class="pick ${n === 'footprints' ? 'sel' : ''}" title="${lab}" aria-label="${lab}" data-ic="${n}">${icon(n, 'ic')}</button>`)
          .join('')}</div>`,
    )
    .join('')}
  <p class="fl">色</p>
  <div class="sw">${hues.map(([h, l]) => `<button class="dot ${l === '若葉' ? 'sel' : ''}" style="--c:${h}" data-c="${h}" aria-label="${l}"><i></i><span>${l}</span></button>`).join('')}</div>
  <div class="prev" id="prev"><p class="ph">左上ではこう見える</p>${trig({ n: '陸上部', role: 'オーナー', ic: 'footprints', c: '#93e4bf' })}</div>
  <div class="act"><button class="btn ghost">やめる</button><button class="btn">作る</button></div></div>`

const legacy = [
  { n: 'テストスペース', role: 'メンバー', ic: 'messages-square', c: '#69caff', on: true, def: true },
  { n: 'やほ', role: 'メンバー', ic: 'messages-square', c: '#69caff', unread: 3, def: true },
  { n: '陸上部', role: 'メンバー', ic: 'footprints', c: '#93e4bf' },
]

const html = `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><title>② オーナーが絵と色を選ぶ</title>
<link rel="stylesheet" href="../../../frontend/node_modules/@fontsource/zen-kaku-gothic-new/400.css">
<link rel="stylesheet" href="../../../frontend/node_modules/@fontsource/zen-kaku-gothic-new/700.css">
<link rel="stylesheet" href="../../../frontend/node_modules/@fontsource/ibm-plex-mono/400.css">
<style>
:root{--bg:#050f15;--sf:#0a1820;--tx:#d9effd;--mu:#96b6ca;--bd:#192e3a;--br:#69caff;--onbr:#010d16;--sb:#01060a;--code:#93e4bf;--ib:#456f87;--ease:cubic-bezier(.33,0,.67,1)}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--tx);font:15px/22px 'Zen Kaku Gothic New',system-ui,sans-serif;padding:32px}
h1{font:700 24px/32px 'IBM Plex Mono','Zen Kaku Gothic New',monospace;margin:0 0 4px}h2{font-size:18px;margin:36px 0 4px;border-left:3px solid var(--br);padding-left:10px}
.lead,.sub,.lbl{color:var(--mu);font-size:13px;margin:4px 0 10px}.ic{width:16px;height:16px;flex:none}.ic.mu{color:var(--mu);margin-left:auto}.ic.ck{color:var(--br);margin-left:auto}
.pair{display:flex;gap:24px;flex-wrap:wrap;align-items:flex-start}
.shell{width:300px;height:380px;background:var(--sb);border-radius:10px;border:1px solid var(--bd);overflow:hidden;position:relative}
.shell::before{content:'';position:absolute;inset:0 0 auto;height:2px;background:linear-gradient(90deg,transparent,var(--edge,#69caff) 30%,var(--edge,#69caff) 70%,transparent);box-shadow:0 0 12px var(--edge,#69caff)}
.side{padding:10px;font-size:14px;position:relative;height:100%}.side h4{color:#8db1c6;font-size:12px;margin:14px 0 4px}
.it{display:flex;gap:8px;align-items:center;padding:5px 8px;border-radius:6px;color:#d0edff}.it.on{background:rgba(255,255,255,.09);box-shadow:inset 2px 0 var(--br)}.dim{opacity:.35}
.trig{all:unset;box-sizing:border-box;width:100%;display:flex;align-items:center;gap:10px;padding:8px;border-radius:10px;cursor:pointer;border:1px solid transparent}
.trig:hover{background:rgba(255,255,255,.05);border-color:var(--bd)}
.tn{display:flex;flex-direction:column;min-width:0;line-height:18px}.tn b{font-size:14px}.tn small{font-size:11px;color:var(--mu)}
/* 燐光のランプ: 消えている物は線だけ、いまの物は灯る */
.lamp{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;flex:none;color:var(--c);border:1.5px solid color-mix(in oklab,var(--c) 55%,transparent);background:radial-gradient(circle at 50% 50%,color-mix(in oklab,var(--c) 10%,transparent),transparent 70%);transition:all .25s var(--ease)}
.lamp.on{background:var(--c);color:var(--onbr);border-color:var(--c);box-shadow:0 0 0 3px color-mix(in oklab,var(--c) 18%,transparent),0 0 18px color-mix(in oklab,var(--c) 55%,transparent)}
.trig .lamp.on{animation:hum 4s var(--ease) infinite}@keyframes hum{50%{box-shadow:0 0 0 4px color-mix(in oklab,var(--c) 22%,transparent),0 0 26px color-mix(in oklab,var(--c) 65%,transparent)}}
.lamp.sm{width:26px;height:26px}.lamp.sm .ic{width:14px;height:14px}
.pop{position:absolute;left:10px;right:10px;top:64px;background:rgba(10,24,32,.85);backdrop-filter:blur(14px);border:1px solid #23404f;border-radius:12px;padding:6px;box-shadow:0 12px 40px rgba(0,0,0,.55);animation:open .18s var(--ease) both;transform-origin:top}
@keyframes open{from{opacity:0;transform:scale(.96) translateY(-4px)}}
.ph{font-size:11px;color:var(--mu);margin:6px 8px 4px}
.row{display:flex;align-items:center;gap:10px;padding:7px 8px;border-radius:8px;position:relative;font-size:14px}.row:hover{background:rgba(105,202,255,.07)}
.row.on{background:rgba(105,202,255,.1)}.row.on::before{content:'';position:absolute;left:-6px;top:8px;bottom:8px;width:3px;border-radius:0 3px 3px 0;background:var(--br);box-shadow:0 0 10px var(--br)}
.badge{font-style:normal;font:700 11px 'IBM Plex Mono';background:var(--br);color:var(--onbr);border-radius:999px;padding:0 6px;margin-left:auto}
.pop hr{border:0;border-top:1px solid var(--bd);margin:6px 2px}.row.tool{color:var(--mu)}.row.add{color:var(--code);border:1px dashed #2f5a52;margin-top:4px}
.dlg{width:440px;background:var(--sf);border:1px solid #23404f;border-radius:14px;padding:20px;box-shadow:0 8px 32px rgba(0,0,0,.4)}.dlg h3{margin:0 0 12px;font-size:18px}
.fl{display:flex;justify-content:space-between;align-items:baseline;font-weight:700;font-size:13px;margin:12px 0 6px;flex-direction:row}.fl small{font-weight:400;color:var(--mu);font-size:12px}
label.fl{flex-direction:column;align-items:stretch;gap:6px}
.inp{display:block;border:1px solid var(--ib);border-radius:6px;padding:8px 10px;background:var(--bg);font-weight:400;font-size:15px}.caret{display:inline-block;width:1px;height:16px;background:var(--tx);vertical-align:-3px;margin-left:1px;animation:bl 1s steps(1) infinite}@keyframes bl{50%{opacity:0}}
.cats{display:flex;gap:4px;flex-wrap:wrap;margin-bottom:8px}.cat{all:unset;font-size:12px;padding:3px 10px;border-radius:999px;border:1px solid var(--bd);color:var(--mu);cursor:pointer}.cat:hover{color:var(--tx)}.cat.sel{color:var(--onbr);background:var(--tx);border-color:var(--tx);font-weight:700}
.grid24{display:grid;grid-template-columns:repeat(8,1fr);gap:6px;min-height:84px;align-content:start}.grid24[hidden]{display:none}
.pick{all:unset;display:grid;place-items:center;aspect-ratio:1;border-radius:8px;border:1px solid var(--bd);color:var(--mu);cursor:pointer;font-size:10px;line-height:12px;transition:all .15s var(--ease)}
.pick .ic{width:20px;height:20px}.pick:hover{color:var(--tx);border-color:var(--ib)}
.pick.sel{color:var(--pc);border-color:var(--pc);background:color-mix(in oklab,var(--pc) 12%,transparent);box-shadow:0 0 12px color-mix(in oklab,var(--pc) 30%,transparent)}.dlg{--pc:#93e4bf}
.sw{display:flex;gap:12px}.dot{all:unset;display:grid;justify-items:center;gap:3px;font-size:11px;color:var(--mu);cursor:pointer}.dot i{width:24px;height:24px;border-radius:50%;background:var(--c);display:block;border:2px solid transparent}
.dot.sel i{box-shadow:0 0 0 2px var(--sf),0 0 0 4px var(--c),0 0 12px var(--c)}.dot.sel{color:var(--tx)}
.prev{margin-top:16px;border:1px solid var(--bd);border-radius:10px;padding:4px 6px 6px;background:var(--sb)}
.act{display:flex;justify-content:flex-end;gap:8px;margin-top:16px}.btn{all:unset;background:var(--br);color:var(--onbr);font-weight:700;font-size:14px;border-radius:6px;padding:8px 16px;cursor:pointer}.btn.ghost{background:transparent;color:var(--tx);border:1px solid var(--ib)}
.notes{color:var(--mu);font-size:13px;max-width:760px}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
</style></head><body>
<h1>② オーナーが絵と色を選ぶ（W3 の作風）</h1>
<p class="lead">本人の決定（2026-12-22）: 意味は自動で当てず、作る人が選ぶ。講師への確認は要らない。作風は「端末の燐光」に決め切り、絵は計器の<b>ランプ</b>として扱う。ほかの物は線だけで消えていて、いまの物だけが灯る。</p>

<h2>1. ワークスペースを作る窓</h2>
<p class="sub">名前の下に、種類ごとの絵（全 ${pickable.length} 個）と色 5 色。絵の下の名前は出さない（読み上げとマウスを乗せたときだけ）。選ぶとその場で「左上ではこう見える」に映る。<b>実際に押して試せる</b>。何も選ばなければ「話す」の絵と空色。</p>
<div class="pair">${dialog}</div>

<h2>2. 切り替えのメニュー（いまのワークスペース＝灯っている）</h2>
<p class="sub">切り替えると、そのワークスペースの色がサイドバーの上の縁に流れる。メニューの「いまの行」はチェック＋光の縁。作るは点線の緑。</p>
<div class="pair">
<div><p class="lbl">閉じているとき</p><div class="shell" style="--edge:${wss[0].c}"><div class="side">${trig(wss[0])}${sideRest}</div></div></div>
<div><p class="lbl">押したとき（オーナー）</p><div class="shell" style="--edge:${wss[0].c}"><div class="side">${trig(wss[0])}<div class="dim">${sideRest}</div>${menu(wss, true)}</div></div></div>
<div><p class="lbl">陸上部に切り替えた後</p><div class="shell" style="--edge:${wss[2].c}"><div class="side">${trig({ ...wss[2], on: true })}${sideRest}</div></div></div>
</div>

<h2>3. 前からあるワークスペース</h2>
<p class="sub">絵をまだ選んでいない物は「話す」の絵と空色（既定）。オーナーはメニューの「このワークスペースの絵と色を変える」から、作る窓と同じ選び方で変えられる。メンバーにはその行が出ない。</p>
<div class="pair"><div><p class="lbl">メンバーが押したとき（2 つが既定のまま）</p><div class="shell"><div class="side">${trig(legacy[0])}<div class="dim">${sideRest}</div>${menu(legacy, false)}</div></div></div></div>

<h2>作る範囲（機能として足すもの）</h2>
<ul class="notes">
<li>DB: workspaces に icon（${pickable.length} の名前のどれか）と color（5 色のどれか）の 2 列。既定は messages-square・空色。決まった値以外はサーバーで断る</li>
<li>API: 作るときに icon・color を受け取る（省略可）。オーナーだけが変えられる更新の API を 1 本。メンバーが送ると 403</li>
<li>画面: 作る窓に選ぶ欄、メニューに「変える」（オーナーだけ）、上の縁の色。読み上げは「陸上部、走るの絵」</li>
<li>リアルタイムで他の人の画面の絵が変わるのは作らない（次に一覧を読み込んだときに変わる）＝最小の範囲</li>
</ul>
<script>
const ICONS=${JSON.stringify(Object.fromEntries(pickable.map(([n]) => [n, icon(n, 'ic')])))};
const dlg=document.querySelector('.dlg'),lampEl=document.querySelector('#prev .lamp');
dlg.querySelectorAll('.cat').forEach(b=>b.onclick=()=>{dlg.querySelectorAll('.cat').forEach(x=>x.classList.toggle('sel',x===b));dlg.querySelectorAll('.grid24').forEach(g=>g.hidden=g.dataset.panel!==b.dataset.cat)});
dlg.querySelectorAll('.pick').forEach(b=>b.onclick=()=>{dlg.querySelectorAll('.pick').forEach(x=>x.classList.toggle('sel',x===b));lampEl.innerHTML=ICONS[b.dataset.ic]});
dlg.querySelectorAll('.dot').forEach(b=>b.onclick=()=>{dlg.querySelectorAll('.dot').forEach(x=>x.classList.toggle('sel',x===b));dlg.style.setProperty('--pc',b.dataset.c);lampEl.style.setProperty('--c',b.dataset.c)});
</script>
</body></html>`
fs.writeFileSync(path.join(dir, 'workspace-3.html'), html)
console.log('ok')
