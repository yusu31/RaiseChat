// C の見本（docs/design-preview/c/index.html）を作る。node gen.cjs <出力先>
const fs = require('fs')
const path = require('path')
const { createAvatar } = require('@dicebear/core')
const col = require('@dicebear/collection')

const out = process.argv[2]
const icon = (n, cls = 'ic') =>
  fs
    .readFileSync(path.join(__dirname, 'node_modules/lucide-static/icons', n + '.svg'), 'utf8')
    .replace(/<!--.*?-->/gs, '')
    .replace('<svg', `<svg class="${cls}" aria-hidden="true"`)
    .replace(/\s(width|height)="24"/g, '')

// 今の theme.css のアバターの地（--rc-avatar-1〜6）
const tones = ['0f3a50', '2c3254', '003e3e', '412b4a', '183e27', '4d2837']
function toneOf(id) {
  let h = 0
  for (const c of id) h = (h * 31 + c.codePointAt(0)) >>> 0
  return h % 6
}
const people = [
  { id: 'sato1221', name: '佐藤' },
  { id: 'suzuki1221', name: '鈴木' },
  { id: 'tanaka1221', name: '田中' },
  { id: 'kato', name: '加藤' },
  { id: 'yamada', name: '山田' },
  { id: 'ito', name: '伊藤' },
]
const svg = (style, id, opts = {}) =>
  createAvatar(style, { seed: id, size: 64, backgroundColor: [tones[toneOf(id)]], ...opts })
    .toDataUri()

const styles = {
  now: null,
  thumbs: (id) => svg(col.thumbs, id, { shapeColor: ['69caff', '8ed5fe', '93e4bf', 'f9c46b', 'f597b6'] }),
  bottts: (id) => svg(col.bottts, id),
  fun: (id) => svg(col.funEmoji, id),
}

function av(kind, p, size = 36, badge = true) {
  const first = Array.from(p.name)[0]
  if (kind === 'now')
    return `<span class="av" style="--s:${size}px;background:#${tones[toneOf(p.id)]}">${first}</span>`
  return `<span class="avw" style="--s:${size}px"><img class="av" src="${styles[kind](p.id)}" alt="">${
    badge ? `<b class="ini">${first}</b>` : ''
  }</span>`
}

function avatarCol(kind, title, sub, score) {
  const msgs = [
    [people[0], '5:18', '今日の連絡は #連絡 にまとめます'],
    [people[1], '5:20', '了解です。資料はあとで上げます'],
    [people[2], '5:21', '確認しました 👍'],
  ]
  return `<section class="card">
  <h3>${title}<small>${score}</small></h3><p class="sub">${sub}</p>
  <div class="msgs">${msgs
    .map(([p, t, b]) => `<div class="msg">${av(kind, p)}<div><b>${p.name}</b> <time>${t}</time><p>${b}</p></div></div>`)
    .join('')}</div>
  <p class="lbl">左の DM（20px）</p>
  <div class="dms">${people
    .slice(1, 5)
    .map((p) => `<div class="dm">${av(kind, p, 22, kind !== 'now')}<span>${p.name}</span></div>`)
    .join('')}</div>
  <p class="lbl">6 人を並べたとき（見分け）</p>
  <div class="row6">${people.map((p) => av(kind, p, 40)).join('')}</div>
</section>`
}

// ② ワークスペースの切り替え
const wss = [
  { n: 'テストスペース', c: 'テ', on: true, unread: false },
  { n: 'やほ', c: 'や', unread: true },
  { n: '陸上部', c: '陸', unread: false },
]
const side = (inner) => `<div class="side">${inner}
  <h4>チャンネル</h4>
  <div class="it on">${icon('hash')}連絡</div><div class="it">${icon('lock')}秘密</div>
  <div class="it">${icon('compass')}公開チャンネルを探す</div>
  <h4>DM</h4><div class="it">${av('now', people[1], 20)}鈴木</div></div>`

const wsNow = `<div class="shell">${side(
  `<div class="sel">テストスペース${icon('chevron-down')}</div><p class="note">押すと「選ぶ・テストスペース・やほ・陸上部・＋作る」が同じ一覧に並ぶ</p>`,
)}</div>`

const rail = (labels) => `<nav class="rail ${labels ? 'lab' : ''}">${wss
  .map(
    (w) => `<div class="ws ${w.on ? 'on' : ''}" ${labels ? '' : `data-tip="${w.n}"`}><span class="pill"></span><span class="sq">${w.c}${
      w.unread ? '<i class="dot"></i>' : ''
    }</span>${labels ? `<em>${w.n}</em>` : ''}</div>`,
  )
  .join('')}<hr><div class="ws add" ${labels ? '' : 'data-tip="ワークスペースを作る"'}><span class="sq">${icon('plus')}</span>${
  labels ? '<em>作る</em>' : ''
}</div></nav>`

const wsRail = `<div class="shell">${rail(false)}${side(
  `<div class="wsname">テストスペース</div>`,
)}</div>`
const wsRailLab = `<div class="shell">${rail(true)}${side(
  `<div class="wsname"><small>いまのワークスペース</small>テストスペース</div>`,
)}</div>`

// ③ 全体の視覚
const emptyNow = `<div class="pane"><div class="emptyNow"><p>チャンネルはまだありません</p><button class="btn">チャンネルを追加</button></div></div>`
const emptyPicto = `<div class="pane"><div class="emptyP">
  <div class="picto">${icon('messages-square', 'ic big')}</div>
  <h5>まだチャンネルがありません</h5>
  <p>チャンネルは話題ごとの部屋です。<br>まず「連絡」など 1 つ作ってみましょう。</p>
  <button class="btn">${icon('plus')}チャンネルを作る</button></div></div>`
const emptyTerm = `<div class="pane"><div class="emptyT">
  <div class="term"><div class="bar"><i></i><i></i><i></i><span>テストスペース</span></div>
  <pre><span class="pr">$</span> ls channels/
<span class="mut">（まだありません）</span>
<span class="pr">$</span> <span class="type">チャンネルは話題ごとの部屋です</span><span class="cur"></span></pre></div>
  <button class="btn">${icon('plus')}最初のチャンネルを作る</button></div></div>`

const motion = `<div class="pane motion">
  <div class="msg in">${av('now', people[1])}<div><b>鈴木</b> <time>5:31</time><p>新しい投稿は下からふわっと入る（160ms）</p></div></div>
  <div class="rx"><span class="r pop">👍 <b>2</b></span><span class="r">🎉 <b>1</b></span><span class="r add">${icon('smile-plus')}</span></div>
  <p class="note">押したリアクションは 1 回だけ小さく弾む。送信ボタンは押すと紙飛行機が右へ。動きを減らす設定のときは全部止まる</p>
  <button class="btn send">${icon('send')}送信</button></div>`

const scoreTable = (rows) =>
  `<table><thead><tr><th>案</th><th>見分け 20</th><th>初めて 20</th><th>作風 20</th><th>面白み 30</th><th>軽さ・ライセンス 10</th><th>点</th></tr></thead><tbody>${rows
    .map((r) => `<tr>${r.map((c, i) => `<td${i === 6 ? ' class="pt"' : ''}>${c}</td>`).join('')}</tr>`)
    .join('')}</tbody></table>`

const html = `<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8"><title>C の見本（アバター・ワークスペース・全体の視覚）</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="../../../frontend/node_modules/@fontsource/zen-kaku-gothic-new/400.css">
<link rel="stylesheet" href="../../../frontend/node_modules/@fontsource/zen-kaku-gothic-new/700.css">
<link rel="stylesheet" href="../../../frontend/node_modules/@fontsource/ibm-plex-mono/400.css">
<style>
:root{--bg:#050f15;--sf:#0a1820;--tx:#d9effd;--mu:#96b6ca;--bd:#192e3a;--br:#69caff;--onbr:#010d16;--ac:#8ed5fe;--sb:#01060a;--code:#93e4bf;--ease:cubic-bezier(.33,0,.67,1)}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--tx);font:15px/22px 'Zen Kaku Gothic New',system-ui,sans-serif;padding:32px}
h1{font:700 24px/32px 'IBM Plex Mono','Zen Kaku Gothic New',monospace;margin:0 0 4px}h2{font-size:20px;margin:48px 0 4px;border-left:3px solid var(--br);padding-left:10px}
.lead,.sub,.note{color:var(--mu);font-size:13px;margin:4px 0 12px}
.grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(280px,1fr))}
.card{background:var(--sf);border:1px solid var(--bd);border-radius:12px;padding:16px}
.card h3{margin:0;font-size:16px;display:flex;justify-content:space-between;gap:8px}.card h3 small{font:600 13px 'IBM Plex Mono',monospace;color:var(--br)}
.ic{width:16px;height:16px;flex:none}.ic.big{width:40px;height:40px;stroke-width:1.5}
.av{width:var(--s);height:var(--s);border-radius:6px;display:inline-grid;place-items:center;font-weight:700;font-size:calc(var(--s)*.42);color:#d0edff;flex:none;object-fit:cover}
.avw{position:relative;display:inline-block;width:var(--s);height:var(--s);flex:none}.avw .av{display:block}
.ini{position:absolute;right:-3px;bottom:-3px;min-width:calc(var(--s)*.5);height:calc(var(--s)*.5);padding:0 2px;border-radius:999px;background:var(--bg);border:1.5px solid var(--sf);color:var(--tx);font:700 calc(var(--s)*.3)/1 'Zen Kaku Gothic New';display:grid;place-items:center}
.msgs{margin:12px 0}.msg{display:flex;gap:10px;padding:6px 0}.msg b{font-weight:700}.msg time{color:var(--mu);font:12px 'IBM Plex Mono',monospace}.msg p{margin:0}
.lbl{color:var(--mu);font-size:12px;margin:12px 0 6px}.dms{background:var(--sb);border-radius:8px;padding:6px}.dm{display:flex;gap:8px;align-items:center;padding:4px 6px;font-size:14px}
.row6{display:flex;gap:10px;flex-wrap:wrap}
.shell{display:flex;height:340px;background:var(--sb);border-radius:10px;overflow:hidden;border:1px solid var(--bd)}
.side{flex:1;padding:10px;font-size:14px;min-width:0}.side h4{color:#8db1c6;font-size:12px;margin:14px 0 4px;font-weight:700}
.it{display:flex;gap:8px;align-items:center;padding:5px 8px;border-radius:6px;color:#d0edff}.it.on{background:rgba(255,255,255,.09);box-shadow:inset 2px 0 var(--br)}
.sel{display:flex;justify-content:space-between;align-items:center;border:1px solid #456f87;border-radius:6px;padding:8px 10px;background:var(--sf)}
.wsname{font-weight:700;font-size:16px;padding:4px 4px 0}.wsname small{display:block;color:#8db1c6;font-size:11px;font-weight:400}
.rail{width:64px;flex:none;background:#000306;border-right:1px solid var(--bd);padding:10px 0;display:flex;flex-direction:column;align-items:center;gap:8px}
.rail.lab{width:76px}.rail hr{width:28px;border:0;border-top:1px solid var(--bd);margin:2px 0}
.ws{position:relative;display:flex;flex-direction:column;align-items:center;gap:3px;width:100%;cursor:pointer}
.ws em{font-style:normal;font-size:10px;line-height:12px;color:#8db1c6;max-width:68px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ws.on em{color:var(--tx);font-weight:700}
.sq{position:relative;width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:#0f2a3a;color:var(--tx);font-weight:700;transition:border-radius .2s var(--ease),background .2s var(--ease),transform .2s var(--ease)}
.ws:hover .sq{border-radius:9px;background:#164058}.ws.on .sq{background:var(--br);color:var(--onbr);border-radius:9px;box-shadow:0 0 0 2px #000306,0 0 14px rgba(105,202,255,.45)}
.pill{position:absolute;left:0;top:50%;width:4px;height:0;border-radius:0 4px 4px 0;background:var(--tx);transform:translateY(-50%);transition:height .2s var(--ease)}
.lab .pill{top:20px}.ws:hover .pill{height:16px}.ws.on .pill{height:32px}
.dot{position:absolute;right:-3px;top:-3px;width:10px;height:10px;border-radius:50%;background:var(--br);border:2px solid #000306}
.ws.add .sq{background:transparent;border:1.5px dashed #456f87;color:var(--code)}.ws.add:hover .sq{border-style:solid;background:#0c2128}
.ws[data-tip]:hover::after{content:attr(data-tip);position:absolute;left:58px;top:8px;white-space:nowrap;background:#111;border:1px solid var(--bd);padding:3px 8px;border-radius:6px;font-size:12px;z-index:2}
.pane{background:var(--sf);border:1px solid var(--bd);border-radius:10px;min-height:300px;display:grid;place-items:center;padding:16px}
.btn{display:inline-flex;gap:6px;align-items:center;background:var(--br);color:var(--onbr);border:0;border-radius:6px;padding:8px 14px;font:700 14px 'Zen Kaku Gothic New';cursor:pointer}
.emptyNow{text-align:center}.emptyP{text-align:center;max-width:300px}.emptyP h5{margin:12px 0 4px;font-size:16px}.emptyP p{color:var(--mu);font-size:13px;margin:0 0 14px}
.picto{width:84px;height:84px;margin:auto;border-radius:24px;display:grid;place-items:center;color:var(--br);background:radial-gradient(circle at 50% 40%,rgba(105,202,255,.18),transparent 70%);border:1px solid #1c3a4b;animation:float 4s var(--ease) infinite}
@keyframes float{50%{transform:translateY(-4px)}}
.emptyT{width:100%;max-width:340px;display:grid;gap:14px;justify-items:center}.term{width:100%;border:1px solid #1c3a4b;border-radius:8px;background:#020a0f;box-shadow:0 0 24px rgba(105,202,255,.08)}
.bar{display:flex;gap:5px;align-items:center;padding:6px 10px;border-bottom:1px solid var(--bd);font:11px 'IBM Plex Mono';color:var(--mu)}.bar i{width:8px;height:8px;border-radius:50%;background:#192e3a}.bar span{margin-left:6px}
.term pre{margin:0;padding:12px;font:13px/20px 'IBM Plex Mono','Zen Kaku Gothic New',monospace;white-space:pre-wrap;color:var(--code)}.pr{color:var(--br)}.mut{color:var(--mu)}
.type{display:inline-block;overflow:hidden;white-space:nowrap;vertical-align:bottom;max-width:0;animation:type 2.4s steps(15) .4s forwards}
@keyframes type{to{max-width:15em}}.cur{display:inline-block;width:8px;height:15px;background:var(--br);vertical-align:-2px;margin-left:2px;animation:blink 1s steps(1) infinite}@keyframes blink{50%{opacity:0}}
.motion{place-items:start;align-content:center;gap:10px}.msg.in{animation:in .16s var(--ease) both;animation-iteration-count:1}
@keyframes in{from{opacity:0;transform:translateY(6px)}}
.rx{display:flex;gap:6px;padding-left:46px}.r{display:inline-flex;gap:4px;align-items:center;border:1px solid var(--bd);border-radius:999px;padding:1px 8px;font-size:13px}
.r.pop{border-color:var(--br);background:#152d3a;animation:pop .3s var(--ease) 1s both}@keyframes pop{40%{transform:scale(1.18)}}
.r.add{color:var(--mu)}.btn.send .ic{transition:transform .2s var(--ease)}.btn.send:active .ic{transform:translateX(5px) rotate(-12deg)}
table{border-collapse:collapse;margin-top:16px;font-size:13px;width:100%}th,td{border:1px solid var(--bd);padding:6px 8px;text-align:left}th{background:var(--sf);color:var(--mu);font-weight:400}td.pt{font:700 14px 'IBM Plex Mono';color:var(--br)}
.replay{float:right;background:transparent;color:var(--ac);border:1px solid #456f87;border-radius:6px;padding:4px 10px;cursor:pointer;font:13px 'Zen Kaku Gothic New'}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}.type{max-width:15em}}
</style></head><body>
<h1>C の見本</h1>
<p class="lead">受け入れ確認の 1-1・1-2・1-8・2-1 のメモへの案。採点の重み（本人の決定 2026-12-22）: 見分け 20・初めてでも分かる 20・作風との合い 20・かわいさ／面白み 30・作りの軽さ／ライセンス 10。各 1〜5 点 × 重み。左端はどれも今の画面。</p>

<h2>① アバターを設定していない人の絵</h2>
<p class="lead">キャラはログイン ID から自動で決まる（同じ人はどの画面でも同じ絵）。右下の丸に表示名の 1 文字目を重ね、頭文字の分かりやすさを残す。地の色は今の 6 色のまま。</p>
<div class="grid">
${avatarCol('now', '今：頭文字だけ', '色の四角に 1 文字', '72')}
${avatarCol('bottts', 'A：ロボット（bottts）＋頭文字', '端末の作風に最も合う。<b>作者のライセンス原文を読めていない</b>（サイトの証明書切れ）ので、選ぶなら公開前に要確認', '84')}
${avatarCol('thumbs', 'B：丸い生き物（thumbs）＋頭文字', 'CC0（表記不要）。色を空色・緑・黄・桃の 5 色に絞れる', '80')}
${avatarCol('fun', 'C：顔文字（fun-emoji）＋頭文字', 'CC BY 4.0（credits.md に作者名の表記が必要）。いちばん賑やかだが、暗い地では顔が沈んで見分けにくい', '76')}
</div>
${scoreTable([
  ['今：頭文字だけ', 5, 5, 4, 1, 5, 72],
  ['A：ロボット', 4, 4, 5, 5, 1, 84],
  ['B：丸い生き物', 4, 4, 4, 4, 4, 80],
  ['C：顔文字', 3, 4, 3, 5, 3, 76],
  ['（見本にしない）手描きの人 notionists', 3, 4, 3, 4, 4, 72],
  ['（見本にしない）模様 identicon', 3, 3, 5, 2, 5, 66],
])}

<h2>② ワークスペースの切り替え</h2>
<p class="lead">今は「選ぶ」「一覧」「＋作る」が 1 つの選択欄に混ざっている。案はどちらも、左端に縦の列を足し、選んでいる物（空色の塗り＋左の白い棒＋淡い光）・ほかの物（暗い四角）・作る（点線の枠と緑の ＋）を形で分ける。四角にマウスを乗せると角と棒が変わる。</p>
<div class="grid">
<section class="card"><h3>今：選択欄<small>44</small></h3>${wsNow}</section>
<section class="card"><h3>D：左の列＋名前の札<small>86</small></h3><p class="sub">四角の下に名前。いまの名前を一覧の上にも出す。未読は四角の右上の点</p>${wsRailLab}</section>
<section class="card"><h3>E：左の列（四角だけ）<small>82</small></h3><p class="sub">Discord・Slack と同じ。名前はマウスを乗せたときの吹き出し（スマホでは名前が見えない）</p>${wsRail}</section>
</div>
${scoreTable([
  ['今：選択欄', 2, 2, 3, 1, 5, 44],
  ['D：左の列＋名前', 5, 5, 4, 4, 3, 86],
  ['E：左の列（四角だけ）', 5, 4, 4, 4, 3, 82],
  ['（見本にしない）名前を押すと開く（Linear 型）', 3, 4, 4, 2, 4, 64],
])}

<h2>③ 全体の視覚（0 件の画面と小さな動き）<button class="replay" onclick="location.reload()">動きをもう一度</button></h2>
<p class="lead">NN/g の空の画面の 3 点（今の状態を伝える・短い案内・次の行動へのボタン 1 つ）に合わせる。動きは 160〜300ms で 1 回だけ。動きを減らす設定のときは止める。</p>
<div class="grid">
<section class="card"><h3>今：文字とボタン<small>—</small></h3>${emptyNow}</section>
<section class="card"><h3>F：端末のプロンプト風<small>90</small></h3><p class="sub">端末の窓に「まだありません」と打ち込まれ、カーソルが点滅。作風の「端末の燐光」をそのまま使う</p>${emptyTerm}</section>
<section class="card"><h3>G：線のピクトグラム<small>80</small></h3><p class="sub">今のアイコン（lucide）と同じ線の太さの大きな絵が、ゆっくり上下する</p>${emptyPicto}</section>
<section class="card"><h3>F・G 共通：小さな動き<small></small></h3>${motion}</section>
</div>
${scoreTable([
  ['F：端末のプロンプト風', 4, 4, 5, 5, 4, 90],
  ['G：線のピクトグラム', 4, 5, 4, 3, 5, 80],
  ['（見本にしない）Magic UI の背景模様＋光る枠', 3, 3, 4, 4, 2, 68],
])}
<p class="note">出典: 調査（2026-12-22）NN/g「Designing Empty States in Complex Applications」・MDN prefers-reduced-motion・DiceBear のライセンス一覧。Slack・Discord の実画面は一次情報を取れていない（推測の印つき）。絵は @dicebear/collection 9.4.3、アイコンは lucide-static 1.94.0。</p>
</body></html>`
fs.mkdirSync(path.dirname(out), { recursive: true })
fs.writeFileSync(out, html)
console.log('wrote', out, html.length)
