// 液体のタブバーの見本（docs/design-preview/c/tabbar.html）。node gen6.cjs <出力フォルダ>
// 投稿の素材・コードは使わず、依頼文の観察の仕様から自作。部品は lucide のアイコン（ISC）だけ
const fs = require('fs')
const path = require('path')
const dir = process.argv[2]
const inner = (n) =>
  fs
    .readFileSync(path.join(__dirname, 'node_modules/lucide-static/icons', n + '.svg'), 'utf8')
    .replace(/<!--.*?-->/gs, '')
    .replace(/^[\s\S]*?<svg[^>]*>/, '')
    .replace(/<\/svg>\s*$/, '')
    .trim()
const tabs = [
  { id: 'channels', ic: 'hash', label: 'チャンネル', c: '#69caff' },
  { id: 'dm', ic: 'message-circle', label: 'DM', c: '#b9a7ff' },
  { id: 'search', ic: 'search', label: '検索', c: '#f9c46b' },
  { id: 'members', ic: 'users', label: 'メンバー', c: '#f597b6' },
  { id: 'me', ic: 'user-round', label: '自分', c: '#93e4bf' },
]
const gridIcons = ['hash', 'message-circle', 'search', 'users', 'user-round', 'bell', 'paperclip', 'smile', 'image', 'file-text', 'at-sign', 'lock', 'compass', 'send', 'pin', 'calendar', 'link', 'star', 'heart', 'mic', 'folder', 'code', 'coffee', 'sparkles']
const symbols = gridIcons.map((n) => `<symbol id="g-${n}" viewBox="0 0 24 24">${inner(n)}</symbol>`).join('')
const tabSyms = tabs.map((t) => `<symbol id="t-${t.id}" viewBox="0 0 24 24">${inner(t.ic)}</symbol>`).join('')

// 格子: 幅 390 を 7 列、高さ 780 を 14 行（98 個の use を 1 つの mask に）
function grid(w, h) {
  const cols = 7, step = w / cols, rows = Math.ceil(h / step)
  let s = ''
  let k = 0
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const n = gridIcons[(k++ * 7 + r) % gridIcons.length]
      s += `<use href="#g-${n}" x="${(c * step + step / 2 - 13).toFixed(1)}" y="${(r * step + step / 2 - 13).toFixed(1)}" width="26" height="26"/>`
    }
  return s
}

const msgs = [
  ['佐藤', '5:18', '今日の連絡は #連絡 にまとめます'],
  ['鈴木', '5:20', '了解です。資料はあとで上げます'],
  ['田中', '5:21', '確認しました 👍'],
  ['鈴木', '5:31', '明日の練習は 7 時からです'],
]

const phone = (key, withApp) => `<div class="phone" id="${key}" data-app="${withApp ? 1 : 0}">
  <svg class="bg" viewBox="0 0 390 780" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <radialGradient id="${key}-glow" gradientUnits="userSpaceOnUse" cx="78" cy="720" r="430">
        <stop offset="0" stop-color="#69caff" stop-opacity="1" class="s0"/>
        <stop offset=".3" stop-color="#69caff" stop-opacity=".7" class="s1"/>
        <stop offset="1" stop-color="#69caff" stop-opacity=".05" class="s2"/>
      </radialGradient>
      <mask id="${key}-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="390" height="780">
        <g fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${grid(390, 780)}</g>
      </mask>
    </defs>
    <g mask="url(#${key}-mask)"><rect width="390" height="780" fill="#10242f"/><rect class="glowrect" width="390" height="780" fill="url(#${key}-glow)"/></g>
  </svg>
  ${
    withApp
      ? `<div class="app"><header><svg class="hi" viewBox="0 0 24 24"><use href="#t-channels"/></svg><b>連絡</b></header>
    ${msgs.map(([n, t, b]) => `<div class="m"><span class="av">${n[0]}</span><div><b>${n}</b> <time>${t}</time><p>${b}</p></div></div>`).join('')}
    <div class="composer">メッセージを書く</div></div>`
      : ''
  }
  <nav class="bar" aria-label="画面の切り替え">
    <svg class="goo" aria-hidden="true"><g filter="url(#goo)"><circle class="blob" r="0"/><circle class="tail" r="0"/></g></svg>
    ${tabs
      .map(
        (t, i) => `<button class="tab" data-i="${i}" aria-label="${t.label}" ${i === 0 ? 'aria-current="page"' : ''} style="--c:${t.c}">
      <span class="halo" aria-hidden="true">${Array.from({ length: 16 }, (_, d) => `<i style="--a:${(d * 360) / 16}deg;--r:${d % 2 ? 34 : 27}px;--o:${d % 2 ? 0.45 : 0.9}"></i>`).join('')}</span>
      <svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
        <defs><clipPath id="${key}-clip-${i}"><rect class="fillrect" x="-2" y="${i === 0 ? -2 : 26}" width="28" height="28"/></clipPath></defs>
        <use href="#t-${t.id}" class="line"/>
        <g clip-path="url(#${key}-clip-${i})"><use href="#t-${t.id}" class="solid"/></g>
      </svg></button>`,
      )
      .join('')}
  </nav></div>`

const html = `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>液体のタブバー（見本）</title>
<link rel="stylesheet" href="../../../frontend/node_modules/@fontsource/zen-kaku-gothic-new/400.css">
<link rel="stylesheet" href="../../../frontend/node_modules/@fontsource/zen-kaku-gothic-new/700.css">
<link rel="stylesheet" href="../../../frontend/node_modules/@fontsource/ibm-plex-mono/400.css">
<style>
:root{--bg:#050f15;--sf:#0a1820;--tx:#d9effd;--mu:#96b6ca;--bd:#192e3a;--br:#69caff}
*{box-sizing:border-box}body{margin:0;background:#02080c;color:var(--tx);font:15px/22px 'Zen Kaku Gothic New',system-ui,sans-serif;padding:28px}
h1{font:700 24px/32px 'IBM Plex Mono','Zen Kaku Gothic New',monospace;margin:0 0 4px}.lead{color:var(--mu);font-size:13px;margin:4px 0 14px;max-width:900px}
.ctl{display:flex;gap:18px;flex-wrap:wrap;margin-bottom:16px;font-size:13px;color:var(--mu)}.ctl label{display:flex;gap:6px;align-items:center;cursor:pointer}
.row{display:flex;gap:28px;flex-wrap:wrap;align-items:flex-start}.cap{color:var(--mu);font-size:12px;margin:0 0 6px}
.phone{position:relative;width:390px;height:780px;border-radius:36px;overflow:hidden;background:#05090d;border:1px solid #1b2a33;box-shadow:0 20px 60px rgba(0,0,0,.6)}
.bg{position:absolute;inset:0;width:100%;height:100%;transition:opacity .4s}.nobg .bg{opacity:0}
.phone[data-app="1"] .bg{opacity:.55}.phone[data-app="1"].nobg .bg{opacity:0}
.app{position:absolute;inset:0;padding:18px 16px 120px;display:flex;flex-direction:column;gap:6px}
.app header{display:flex;gap:8px;align-items:center;font-size:17px;padding:8px 4px 12px;border-bottom:1px solid var(--bd);margin-bottom:6px}.hi{width:18px;height:18px;fill:none;stroke:#69caff;stroke-width:2;stroke-linecap:round}
.m{display:flex;gap:10px;padding:6px 4px;background:rgba(5,15,21,.72);border-radius:8px}.av{width:34px;height:34px;border-radius:7px;background:#2c3254;display:grid;place-items:center;font-weight:700;flex:none}.m p{margin:0}.m time{color:var(--mu);font:12px 'IBM Plex Mono'}
.composer{margin-top:auto;border:1px solid #456f87;border-radius:10px;padding:12px;color:var(--mu);background:rgba(10,24,32,.9)}
.bar{position:absolute;left:18px;right:18px;bottom:22px;height:76px;border-radius:999px;display:flex;justify-content:space-around;align-items:center;padding:0 8px;
  background:rgba(6,12,16,.55);backdrop-filter:blur(16px) saturate(140%);-webkit-backdrop-filter:blur(16px) saturate(140%);
  border:1px solid rgba(214,232,245,.22);box-shadow:0 1px 0 rgba(255,255,255,.08) inset,0 10px 30px rgba(0,0,0,.45)}
.goo{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}
.tab{position:relative;width:56px;height:56px;border:0;background:none;padding:0;display:grid;place-items:center;cursor:pointer;border-radius:50%;-webkit-tap-highlight-color:transparent}
.tab:focus-visible{outline:2px solid var(--c);outline-offset:2px}
.ico{width:30px;height:30px;overflow:visible;position:relative}
.ico .line{fill:none;stroke:#e8f2f8;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;transition:stroke .3s}
.ico .solid{fill:var(--c);stroke:var(--c);stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.tab[aria-current] .ico .line{stroke:var(--c)}
.halo{position:absolute;inset:0;pointer-events:none}
.halo i{position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px;border-radius:50%;background:var(--c);opacity:0;transform:rotate(var(--a)) translateY(0) scale(.4)}
.tab.burst .halo i{animation:halo .9s cubic-bezier(.2,.7,.2,1) forwards}
@keyframes halo{0%{opacity:0;transform:rotate(var(--a)) translateY(-10px) scale(.4)}25%{opacity:var(--o)}100%{opacity:0;transform:rotate(var(--a)) translateY(calc(var(--r) * -1)) scale(1)}}
.tab.tap .ico{animation:tap .28s ease}@keyframes tap{50%{transform:scale(.9)}}
.notes{color:var(--mu);font-size:13px;max-width:900px}.notes b{color:var(--tx)}
table{border-collapse:collapse;font-size:13px;margin:10px 0;max-width:900px}th,td{border:1px solid var(--bd);padding:5px 8px;text-align:left}th{color:var(--mu);font-weight:400;background:var(--sf)}
</style></head><body>
<svg width="0" height="0" style="position:absolute"><defs>${symbols}${tabSyms}
<filter id="goo" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur in="SourceGraphic" stdDeviation="5" result="b"/><feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9"/></filter></defs></svg>
<h1>液体のタブバー（見本）</h1>
<p class="lead">SNS の投稿の観察の仕様から自作（素材・コードは使っていない）。RaiseChat のスマホ幅に置いたら、の見本。タブを押すと、前の色がしずくに縮んで弧を描いて飛び、着いた絵を下から満たし、点の輪が広がり、背景の格子に色がにじむ。<b>押して試せる</b>（矢印キーでも動く）。</p>
<div class="ctl">
  <label><input type="checkbox" id="bgOn" checked> 背景の格子</label>
  <label><input type="checkbox" id="calm"> 動きを減らす（設定の代わり）</label>
  <label>速さ <input type="range" id="speed" min="500" max="1100" step="50" value="760"> <span id="sv">760ms</span></label>
</div>
<div class="row">
  <div><p class="cap">A: 演出だけ（投稿の見た目に近い）</p>${phone('pa', false)}</div>
  <div><p class="cap">B: RaiseChat のチャンネルの画面に置いた場合（格子は薄く）</p>${phone('pb', true)}</div>
</div>
<h2 style="font-size:16px;margin-top:28px">今の RaiseChat に入れるときの見通し</h2>
<table><tr><th>点</th><th>見通し</th></tr>
<tr><td>置き場所</td><td>今のスマホ幅は左上の ☰ で横からメニューを出す形。下のタブバーにするなら、スマホ幅だけ ☰ をタブバーに置き換える（PC 幅は今の左の一覧のまま）</td></tr>
<tr><td>行き先</td><td>チャンネル・DM・検索・メンバー・自分の 5 つ。今の URL（/w/:id/c/:id など）と結び、戻る・進む・再読み込みでも正しいタブが光る</td></tr>
<tr><td>色</td><td>5 色は②のワークスペースの色（空・藤・琥珀・桜・若葉）と同じ。作風（端末の燐光）の中で使える明るさの段</td></tr>
<tr><td>部品</td><td>追加なし（SVG・素の JS・lucide）。React では useRef と requestAnimationFrame で同じ作り</td></tr>
<tr><td>気になる所</td><td>格子の背景は、メッセージの文字の後ろでは読みにくくなる（B で確かめられる）。入れるなら格子はタブバーの周りだけ、または切り替えの瞬間だけ光らせる</td></tr></table>
<script>
const TABS=${JSON.stringify(tabs.map((t) => t.c))};
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const lerpC=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t));const css=c=>'rgb('+c.join(',')+')';
const calmQ=matchMedia('(prefers-reduced-motion: reduce)');
let DUR=760;
const easeInOut=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const springOut=t=>{const c1=1.4,c3=c1+1;return 1+c3*Math.pow(t-1,3)+c1*Math.pow(t-1,2)}; // 少しだけ行き過ぎて戻る
function setup(root){
  const bar=root.querySelector('.bar'),tabs=[...root.querySelectorAll('.tab')],blob=root.querySelector('.blob'),tail=root.querySelector('.tail');
  const g=root.querySelector('radialGradient'),stops=[...g.querySelectorAll('stop')],rects=tabs.map(t=>t.querySelector('.fillrect'));
  let cur=0,raf=0,blobPos=null,glow={x:0,y:0,c:hex(TABS[0])};
  const center=i=>{const b=bar.getBoundingClientRect(),r=tabs[i].getBoundingClientRect();return{x:r.left-b.left+r.width/2,y:r.top-b.top+r.height/2}};
  const toPhone=i=>{const p=root.getBoundingClientRect(),r=tabs[i].getBoundingClientRect(),s=390/p.width;return{x:(r.left-p.left+r.width/2)*s,y:(r.top-p.top+r.height/2)*s}};
  function paintGlow(x,y,c){g.setAttribute('cx',x);g.setAttribute('cy',y);stops.forEach(s=>s.setAttribute('stop-color',c));}
  const p0=toPhone(0);glow.x=p0.x;glow.y=p0.y;paintGlow(p0.x,p0.y,TABS[0]);
  function fill(i,v){rects[i].setAttribute('y',(26-28*v).toFixed(2))}
  const calm=()=>calmQ.matches||document.getElementById('calm').checked;
  function go(i){
    if(i===cur){tabs[i].classList.remove('tap');void tabs[i].offsetWidth;tabs[i].classList.add('tap');return}
    const from=cur;cur=i;
    tabs.forEach((t,k)=>t.toggleAttribute('aria-current',k===i));tabs[i].setAttribute('aria-current','page');
    cancelAnimationFrame(raf);
    const target=toPhone(i),cTo=hex(TABS[i]);
    if(calm()){rects.forEach((r,k)=>fill(k,k===i?1:0));blob.setAttribute('r',0);tail.setAttribute('r',0);glow={x:target.x,y:target.y,c:cTo};paintGlow(target.x,target.y,TABS[i]);return}
    // 途中で押し直したときは、しずくの今の位置・色から出直す（古い動きは残さない）
    const a=blobPos?{...blobPos}:{...center(from),c:hex(TABS[from])},b=center(i);
    const fillStart=rects.map((r,k)=>(26-parseFloat(r.getAttribute('y')))/28);
    const gFrom={...glow};
    const dist=Math.abs(b.x-a.x),lift=26+dist*.22;
    const t0=performance.now();tabs[i].classList.remove('burst');
    function step(now){
      const t=Math.min(1,(now-t0)/DUR);
      // 0〜.22: 前の絵の色が抜けて、しずくに縮む
      const drain=Math.min(1,t/.22);
      rects.forEach((r,k)=>{if(k!==i)fill(k,fillStart[k]*(1-easeInOut(drain)))});
      // .1〜.78: 弧を描いて飛ぶ
      const ft=Math.max(0,Math.min(1,(t-.1)/.68)),e=easeInOut(ft);
      const mx=(a.x+b.x)/2,my=Math.min(a.y,b.y)-lift;
      const x=(1-e)*(1-e)*a.x+2*(1-e)*e*mx+e*e*b.x,y=(1-e)*(1-e)*a.y+2*(1-e)*e*my+e*e*b.y;
      const rgb=lerpC(a.c,cTo,e),col=css(rgb);
      let r=t<.22?17-8*drain:(t<.78?9+Math.sin(ft*Math.PI)*2:9+10*springOut(Math.min(1,(t-.78)/.22)));
      if(t>.9)r*=Math.max(0,1-(t-.9)/.1);
      blob.setAttribute('cx',x);blob.setAttribute('cy',y);blob.setAttribute('r',Math.max(0,r).toFixed(2));blob.setAttribute('fill',col);
      const e2=easeInOut(Math.max(0,ft-.12)/.88),tx=(1-e2)*(1-e2)*a.x+2*(1-e2)*e2*mx+e2*e2*b.x,ty=(1-e2)*(1-e2)*a.y+2*(1-e2)*e2*my+e2*e2*b.y;
      tail.setAttribute('cx',tx);tail.setAttribute('cy',ty);tail.setAttribute('r',(ft>0&&ft<1?6:0));tail.setAttribute('fill',col);
      blobPos={x,y,c:rgb};
      // .72〜1: 着いた絵を下から満たす
      fill(i,Math.max(fillStart[i],springOut(Math.max(0,Math.min(1,(t-.72)/.28)))));
      if(t>=.74&&!tabs[i].classList.contains('burst'))tabs[i].classList.add('burst');
      // 背景のにじみも同じ速さで寄っていく
      const gx=gFrom.x+(target.x-gFrom.x)*e,gy=gFrom.y+(target.y-gFrom.y)*e;glow={x:gx,y:gy,c:rgb};paintGlow(gx,gy,col);
      if(t<1)raf=requestAnimationFrame(step);else{blobPos=null;blob.setAttribute('r',0);tail.setAttribute('r',0);glow.c=cTo}
    }
    raf=requestAnimationFrame(step);
  }
  tabs.forEach((t,k)=>t.addEventListener('click',()=>go(k)));
  bar.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){const n=(cur+(e.key==='ArrowRight'?1:4))%5;tabs[n].focus();go(n);e.preventDefault()}});
  return go;
}
const goers=[setup(document.getElementById('pa')),setup(document.getElementById('pb'))];
document.getElementById('bgOn').onchange=e=>document.querySelectorAll('.phone').forEach(p=>p.classList.toggle('nobg',!e.target.checked));
document.getElementById('speed').oninput=e=>{DUR=+e.target.value;document.getElementById('sv').textContent=DUR+'ms'};
</script></body></html>`
fs.writeFileSync(path.join(dir, 'tabbar.html'), html)
console.log('ok', html.length)
