// ① アバターの追加 5 案（docs/design-preview/c/avatar-more.html）。node gen2.cjs <出力先>
const fs = require('fs')
const path = require('path')
const React = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
const Boring = require('boring-avatars').default
const { createAvatar } = require('@dicebear/core')
const col = require('@dicebear/collection')

const out = process.argv[2]
const tones = ['0f3a50', '2c3254', '003e3e', '412b4a', '183e27', '4d2837']
const bright = ['69caff', '93e4bf', 'f9c46b', 'f597b6', 'b9a7ff', '8ed5fe']
function hash(id) {
  let h = 0
  for (const c of id) h = (h * 31 + c.codePointAt(0)) >>> 0
  return h
}
const toneOf = (id) => hash(id) % 6
const people = [
  { id: 'sato1221', name: '佐藤' },
  { id: 'suzuki1221', name: '鈴木' },
  { id: 'tanaka1221', name: '田中' },
  { id: 'kato', name: '加藤' },
  { id: 'yamada', name: '山田' },
  { id: 'ito', name: '伊藤' },
]
const uri = (s) => 'data:image/svg+xml;utf8,' + encodeURIComponent(s)
const dice = (style, id, o) => createAvatar(style, { seed: id, size: 64, ...o }).toDataUri()

const kinds = {
  b: {
    t: 'B：丸い生き物（前の見本）',
    sub: 'thumbs（CC0）。基準として並べる',
    img: (id) => dice(col.thumbs, id, { backgroundColor: [tones[toneOf(id)]], shapeColor: ['69caff', '8ed5fe', '93e4bf', 'f9c46b', 'f597b6'] }),
  },
  glow: {
    t: 'B-1：燐光',
    sub: '同じ生き物を、暗い地の上で淡く光らせる。地は透明で、後ろに人ごとの色の光',
    img: (id) => dice(col.thumbs, id, { backgroundColor: ['transparent'], shapeColor: [bright[toneOf(id)]], scale: 90 }),
    cls: 'glow',
  },
  peek: {
    t: 'B-2：丸窓からのぞく',
    sub: '丸い窓の下から生き物が顔を出す。少し大きく・少し傾ける',
    img: (id) =>
      dice(col.thumbs, id, {
        backgroundColor: [tones[toneOf(id)]],
        shapeColor: ['69caff', '8ed5fe', '93e4bf', 'f9c46b', 'f597b6'],
        scale: 125,
        translateY: 14,
        shapeRotation: [-12, 12],
      }),
    cls: 'round',
  },
  beam: {
    t: 'B-3：色の形に顔（Boring Avatars・beam）',
    sub: 'MIT。点の目と口だけ。形と色は名前から。色はアプリの 5 色に絞る',
    img: (id) =>
      uri(
        renderToStaticMarkup(
          React.createElement(Boring, {
            name: id,
            variant: 'beam',
            size: 64,
            square: true,
            colors: ['#b9a7ff', '#69caff', '#93e4bf', '#f9c46b', '#f597b6'],
          }),
        ),
      ),
  },
  pixel: {
    t: 'B-4：ドット絵の顔（pixelArtNeutral）',
    sub: 'CC0。レトロな端末の味。目と口だけのドット',
    img: (id) => dice(col.pixelArtNeutral, id, { backgroundColor: [bright[toneOf(id)]], eyesColor: ['010d16'], mouthColor: ['010d16'] }),
  },
  line: {
    t: 'B-5：線の顔（loreleiNeutral）',
    sub: 'CC0。細い線で描いた顔。地は淡い色',
    img: (id) => dice(col.loreleiNeutral, id, { backgroundColor: ['cdeeff', 'd6f7e8', 'fde9c4', 'fcd8e5', 'e3dcff'] }),
    cls: 'round',
  },
}

function av(k, p, size = 36) {
  const first = Array.from(p.name)[0]
  const kind = kinds[k]
  return `<span class="avw ${kind.cls ?? ''}" style="--s:${size}px;--glow:#${bright[toneOf(p.id)]}"><img class="av" src="${kind.img(
    p.id,
  )}" alt=""><b class="ini">${first}</b></span>`
}
const card = (k) => {
  const kind = kinds[k]
  const msgs = [
    [people[0], '5:18', '今日の連絡は #連絡 にまとめます'],
    [people[1], '5:20', '了解です。資料はあとで上げます'],
    [people[2], '5:21', '確認しました 👍'],
  ]
  return `<section class="card ${k === 'b' ? 'base' : ''}"><h3>${kind.t}</h3><p class="sub">${kind.sub}</p>
  <div class="msgs">${msgs.map(([p, t, b]) => `<div class="msg">${av(k, p)}<div><b>${p.name}</b> <time>${t}</time><p>${b}</p></div></div>`).join('')}</div>
  <p class="lbl">左の DM（22px）</p><div class="dms">${people.slice(1, 5).map((p) => `<div class="dm">${av(k, p, 22)}<span>${p.name}</span></div>`).join('')}</div>
  <p class="lbl">6 人（見分け）</p><div class="row6">${people.map((p) => av(k, p, 44)).join('')}</div></section>`
}

const html = `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><title>① アバターの追加 5 案</title>
<link rel="stylesheet" href="../../../frontend/node_modules/@fontsource/zen-kaku-gothic-new/400.css">
<link rel="stylesheet" href="../../../frontend/node_modules/@fontsource/zen-kaku-gothic-new/700.css">
<link rel="stylesheet" href="../../../frontend/node_modules/@fontsource/ibm-plex-mono/400.css">
<style>
:root{--bg:#050f15;--sf:#0a1820;--tx:#d9effd;--mu:#96b6ca;--bd:#192e3a;--br:#69caff;--sb:#01060a}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--tx);font:15px/22px 'Zen Kaku Gothic New',system-ui,sans-serif;padding:32px}
h1{font:700 24px/32px 'IBM Plex Mono','Zen Kaku Gothic New',monospace;margin:0 0 4px}.lead,.sub{color:var(--mu);font-size:13px;margin:4px 0 12px}
.grid{display:grid;gap:16px;grid-template-columns:repeat(3,minmax(0,1fr))}
.card{background:var(--sf);border:1px solid var(--bd);border-radius:12px;padding:16px}.card.base{border-style:dashed}.card h3{margin:0;font-size:16px}
.avw{position:relative;display:inline-block;width:var(--s);height:var(--s);flex:none}
.av{display:block;width:100%;height:100%;border-radius:calc(var(--s)*.2);object-fit:cover}
.round .av{border-radius:50%}
.glow .av{border-radius:50%;background:radial-gradient(circle at 50% 60%,color-mix(in oklab,var(--glow) 32%,transparent),transparent 70%);filter:drop-shadow(0 0 calc(var(--s)*.12) color-mix(in oklab,var(--glow) 55%,transparent))}
.ini{position:absolute;right:-3px;bottom:-3px;min-width:calc(var(--s)*.5);height:calc(var(--s)*.5);padding:0 2px;border-radius:999px;background:var(--bg);border:1.5px solid var(--sf);color:var(--tx);font:700 calc(var(--s)*.3)/1 'Zen Kaku Gothic New';display:grid;place-items:center}
.msgs{margin:12px 0}.msg{display:flex;gap:10px;padding:6px 0}.msg time{color:var(--mu);font:12px 'IBM Plex Mono',monospace}.msg p{margin:0}
.lbl{color:var(--mu);font-size:12px;margin:12px 0 6px}.dms{background:var(--sb);border-radius:8px;padding:6px}.dm{display:flex;gap:8px;align-items:center;padding:4px 6px;font-size:14px}
.row6{display:flex;gap:12px;flex-wrap:wrap}table{border-collapse:collapse;margin-top:16px;font-size:13px;max-width:900px;width:100%}th,td{border:1px solid var(--bd);padding:6px 8px;text-align:left}th{background:var(--sf);color:var(--mu);font-weight:400}td.pt{font:700 14px 'IBM Plex Mono';color:var(--br)}
</style></head><body>
<h1>① アバター：B の感じで追加の 5 案</h1>
<p class="lead">どれも表記の義務が無い（CC0・MIT）。キャラはログイン ID で決まり、右下に頭文字。左上の点線の枠が前の見本の B。</p>
<div class="grid">${Object.keys(kinds).map(card).join('')}</div>
<table><thead><tr><th>案</th><th>見分け 20</th><th>初めて 20</th><th>作風 20</th><th>面白み 30</th><th>軽さ・ライセンス 10</th><th>点</th></tr></thead><tbody><tr><td>B：丸い生き物（前の見本）</td><td>4</td><td>4</td><td>4</td><td>4</td><td>4</td><td class="pt">80</td></tr><tr><td>B-1：燐光</td><td>4</td><td>4</td><td>5</td><td>4</td><td>4</td><td class="pt">84</td></tr><tr><td>B-2：丸窓からのぞく</td><td>4</td><td>4</td><td>4</td><td>5</td><td>4</td><td class="pt">86</td></tr><tr><td>B-3：色の形に顔</td><td>4</td><td>4</td><td>4</td><td>4</td><td>4</td><td class="pt">80</td></tr><tr><td>B-4：ドット絵の顔</td><td>4</td><td>4</td><td>5</td><td>4</td><td>4</td><td class="pt">84</td></tr><tr><td>B-5：線の顔</td><td>3</td><td>4</td><td>3</td><td>4</td><td>4</td><td class="pt">72</td></tr></tbody></table>
<p class="sub">絵: @dicebear/collection 9.4.3（thumbs・pixelArtNeutral・loreleiNeutral＝CC0）、boring-avatars 2.0.4（MIT）。</p>
</body></html>`
fs.writeFileSync(out, html)
console.log('wrote', out, html.length)
