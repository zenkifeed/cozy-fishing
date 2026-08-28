/* ============================================================
   check_sync.js — đối chiếu bản dựng HTML với fishing_config.json
   Chạy:  node check_sync.js
   ------------------------------------------------------------
   Vì sao cần: `cozy_fishing_v17.html` tự cài lại công thức bằng
   JavaScript, không dùng chung code với `stillwater-core/`. Hai bên
   lệch nhau là chuyện đã xảy ra thật (ARC_K, Relaxed mode) và chỉ
   lộ ra khi đối chiếu. Script này biến việc đối chiếu đó thành
   một lệnh chạy được, thay vì phải rà bằng mắt.

   Nguyên tắc: `fishing_config.json` là NGUỒN CHUẨN. HTML lệch thì
   sửa HTML, không sửa ngược lại.
   ============================================================ */
const fs = require('fs');
const path = require('path');

const HTML = path.join(__dirname, 'cozy_fishing_v17.html');
const JSONP = path.join(__dirname, 'stillwater-core/Assets/StreamingAssets/fishing_config.json');

const cfg = JSON.parse(fs.readFileSync(JSONP, 'utf8'));
const core = cfg.fishing_core;
const js = fs.readFileSync(HTML, 'utf8').match(/<script>([\s\S]*)<\/script>/)[1];

let pass = 0, fail = 0;
const ok  = (m, d) => { pass++; console.log(`  ✓ ${m}${d ? '  — ' + d : ''}`); };
const bad = (m, d) => { fail++; console.log(`  ✗ ${m}${d ? '  — ' + d : ''}`); };

/* Lấy giá trị một hằng số trong khối CFG của HTML. Chấp nhận cả biểu thức
   (vd ARC_K:1/1.6) — eval để so bằng số, vì viết dạng biểu thức là CỐ Ý:
   nó giữ ràng buộc ARC_K = 1/ARROW_SWEEP không bị gõ lệch.               */
function htmlConst(name) {
  const m = js.match(new RegExp(`\\b${name}\\s*:\\s*([^,}\\n]+)`));
  if (!m) return undefined;
  try { return Function(`"use strict";return (${m[1].trim()})`)(); }
  catch { return m[1].trim(); }
}

console.log('\n── Hằng số fishing_core ──');
const SKIP = new Set(Object.keys(core).filter(k => k.startsWith('_')));
for (const [k, want] of Object.entries(core)) {
  if (SKIP.has(k)) continue;
  const got = htmlConst(k);
  if (got === undefined)                    bad(k, 'HTML không có hằng số này');
  else if (typeof want === 'boolean')       (got === want ? ok : bad)(k, `${got}`);
  else if (Math.abs(got - want) < 1e-9)     ok(k, `${want}`);
  else                                      bad(k, `HTML ${got} ≠ config ${want}`);
}

console.log('\n── Ràng buộc nội tại (spec §4) ──');
const c = n => htmlConst(n);
Math.abs(c('ARC_K')    - 1 / c('ARROW_SWEEP'))       < 1e-9
  ? ok('ARC_K = 1/ARROW_SWEEP')    : bad('ARC_K = 1/ARROW_SWEEP', `${c('ARC_K')} ≠ ${1 / c('ARROW_SWEEP')}`);
Math.abs(c('ZONE_MIN') - c('W_HARD_MIN') * c('ARC_K')) < 1e-9
  ? ok('ZONE_MIN = W_HARD_MIN × ARC_K') : bad('ZONE_MIN = W_HARD_MIN × ARC_K');
Math.abs(c('ZONE_MAX') - c('W_HARD_MAX') * c('ARC_K')) < 1e-9
  ? ok('ZONE_MAX = W_HARD_MAX × ARC_K') : bad('ZONE_MAX = W_HARD_MAX × ARC_K');
c('CR_CAP_TOTAL') > c('CR_CAP_DECK')
  ? ok('CR_CAP_TOTAL > CR_CAP_DECK', 'trần đôi còn hiệu lực') : bad('CR_CAP_TOTAL > CR_CAP_DECK');

console.log('\n── Bảng cá ──');
const fishJs = js.match(/const FISH\s*=\s*\[([\s\S]*?)\n\];/)[1];
for (const f of cfg.fish) {
  const row = fishJs.split('\n').find(l => l.includes(`id:'${f.id}'`));
  if (!row) { bad(f.id, 'HTML không có loài này'); continue; }
  const num = key => { const m = row.match(new RegExp(`\\b${key}:\\s*([-\\d.]+)`)); return m ? +m[1] : undefined; };
  const cmp = [['window_mult', 'mult'], ['weight_class', 'wclass'], ['line_req', 'line'],
               ['pull_power', 'pull'], ['pull_power_soft', 'pullSoft'],
               ['base_weight', 'w'], ['luck_weight_per_point', 'luck'], ['price', 'price']];
  const badKeys = cmp.filter(([j, h]) => Math.abs(num(h) - f[j]) > 1e-9)
                     .map(([j, h]) => `${j}: HTML ${num(h)} ≠ ${f[j]}`);
  badKeys.length ? bad(f.id, badKeys.join(' · ')) : ok(f.id, cmp.length + ' trường khớp');
}

console.log('\n── Thẻ tức thời ──');
const consJs = js.match(/const CONSUMABLES\s*=\s*\[([\s\S]*?)\n\];/)[1];
for (const k of cfg.consumables || []) {
  /* Object thẻ trải nhiều dòng nên phải cắt từ `{id:'…'` tới dấu `}` đóng,
     không đọc theo dòng như bảng cá.                                      */
  const start = consJs.indexOf(`{id:'${k.id}'`);
  const row = start < 0 ? '' : consJs.slice(start, consJs.indexOf('}', start) + 1);
  if (!row) { bad(k.id, 'HTML không có thẻ này'); continue; }
  const num = key => { const m = row.match(new RegExp(`\\b${key}:\\s*([-\\d.]+)`)); return m ? +m[1] : undefined; };
  const str = key => { const m = row.match(new RegExp(`\\b${key}:\\s*'([^']*)'`)); return m ? m[1] : undefined; };
  const has = key => new RegExp(`\\b${key}:\\s*true`).test(row);
  const bads = [];
  const cmp = (label, got, want) => { if (got !== want) bads.push(`${label}: HTML ${got} ≠ ${want}`); };
  cmp('price',     num('price'),  k.price);
  cmp('currency',  str('cur'),    k.currency);
  cmp('dur',       num('dur'),    k.duration);
  // các trường hiệu ứng là tuỳ chọn — chỉ so khi config có khai báo
  if (k.catch_rate !== undefined) cmp('catchRate', num('catchRate'), k.catch_rate);
  if (k.lure_power !== undefined) cmp('lure',      num('lure'),      k.lure_power);
  if (k.luck       !== undefined) cmp('luck',      num('luck'),      k.luck);
  if (k.auto_hit   !== undefined) cmp('autoHit',   has('autoHit'),   k.auto_hit);
  cmp('starter',   num('starter') || 0, k.starter_qty);
  bads.length ? bad(k.id, bads.join(' · ')) : ok(k.id, `${k.currency} ${k.price} · ${k.duration}s`);
}

/* Vùng câu: từ v0.6.1 bảng này hiện THƯỜNG TRỰC trên HUD, nên nó không còn là
   số nội bộ — người chơi đọc thẳng nó để quyết định lái thuyền đi đâu. Lệch
   giữa config và HTML lúc này là nói dối người chơi, không chỉ là lệch cân
   bằng, nên nó phải có cổng kiểm như bảng cá và bảng thời tiết.            */
console.log('\n── Vùng câu ──');
const zJs = js.match(/const ZONES\s*=\s*\[([\s\S]*?)\n\];/);
if (!zJs) bad('ZONES', 'HTML không có bảng vùng câu');
else for (const k of cfg.zones || []) {
  const start = zJs[1].indexOf(`{id:'${k.id}'`);
  /* Object vùng trải hai dòng và có `mult:{…}` lồng bên trong, nên phải cắt
     tới `}}` (đóng mult rồi đóng vùng) chứ không phải dấu `}` đầu tiên.
     Vùng 'open' có mult rỗng `mult:{}` nên `}}` vẫn đúng.                  */
  const end = zJs[1].indexOf('}}', start);
  const row = start < 0 || end < 0 ? '' : zJs[1].slice(start, end + 2);
  if (!row) { bad(k.id, 'HTML không có vùng này'); continue; }
  const num = key => { const m = row.match(new RegExp(`\\b${key}:\\s*([-\\d.]+)`)); return m ? +m[1] : undefined; };
  const bads = [];
  const cmp = (label, got, want) => { if (Math.abs(got - want) > 1e-9) bads.push(`${label}: HTML ${got} ≠ ${want}`); };
  cmp('x', num('x'), k.x); cmp('z', num('z'), k.z); cmp('r', num('r'), k.r);
  const mJs = row.match(/mult:\s*\{([^}]*)\}/);
  const got = {};
  (mJs ? mJs[1] : '').split(',').forEach(p => {
    const m = p.match(/([a-z_]+)\s*:\s*([-\d.]+)/);
    if (m) got[m[1]] = +m[2];
  });
  // so cả hai chiều: HTML thừa một loài cũng là lệch, không chỉ thiếu
  for (const id of new Set([...Object.keys(got), ...Object.keys(k.mult)])) {
    if (got[id] === undefined)         bads.push(`mult.${id}: HTML thiếu (config ${k.mult[id]})`);
    else if (k.mult[id] === undefined) bads.push(`mult.${id}: HTML có ×${got[id]} nhưng config không có`);
    else cmp(`mult.${id}`, got[id], k.mult[id]);
  }
  bads.length ? bad(k.id, bads.join(' · '))
              : ok(k.id, Object.keys(k.mult).length
                    ? Object.entries(k.mult).map(([i, v]) => `${i} ×${v}`).join(' · ')
                    : 'vùng nền — không nhân loài nào');
}

console.log('\n── Deck mẫu vs kho thẻ ──');
/* DECK_DEFS gõ lại chỉ số của từng thẻ cho dễ đọc, nhưng sumDeck() dựng deck
   từ CARD_POOL. Nếu hai bên lệch thì bảng trên màn Chuẩn bị nói một đằng, số
   thật một nẻo — đã xảy ra thật với LineStrength của Precision Reel.        */
{
  const lit = n => Function('"use strict";return (' + js.match(new RegExp('const ' + n + '\\s*=\\s*(\\[[\\s\\S]*?\\n\\]);'))[1] + ')')();
  const defs = lit('DECK_DEFS'), pool = lit('CARD_POOL');
  const STATS = ['CatchRate', 'Luck', 'LurePower', 'LineStrength', 'SpeedPct'];
  for (const d of defs) {
    const errs = [];
    for (const c of d.cards) {
      const p = pool.find(x => x.n === c.n);
      if (!p) { errs.push(c.n + ': không có trong CARD_POOL'); continue; }
      if (p.slot !== c.slot) errs.push(c.n + ': ô ' + c.slot + ' ≠ ' + p.slot);
      for (const st of STATS)
        if ((c[st] || 0) !== (p[st] || 0)) errs.push(c.n + ' ' + st + ': deck ' + (c[st] || 0) + ' ≠ kho ' + (p[st] || 0));
    }
    errs.length ? bad('deck "' + d.name + '"', errs.join(' · ')) : ok('deck "' + d.name + '"', d.cards.length + ' thẻ khớp kho');
  }
}

console.log('\n── Thời tiết ──');
const wJs = js.match(/const WEATHER\s*=\s*\[([\s\S]*?)\n\];/);
if (!wJs) bad('WEATHER', 'HTML không có bảng thời tiết');
else for (const k of cfg.weather || []) {
  const start = wJs[1].indexOf(`{id:'${k.id}'`);
  const row = start < 0 ? '' : wJs[1].slice(start, wJs[1].indexOf('}', start) + 1);
  if (!row) { bad(k.id, 'HTML không có kiểu thời tiết này'); continue; }
  const num = key => { const m = row.match(new RegExp(`\\b${key}:\\s*([-\\d.]+)`)); return m ? +m[1] : undefined; };
  const bads = [];
  const cmp = (label, got, want) => { if (Math.abs(got - want) > 1e-9) bads.push(`${label}: HTML ${got} ≠ ${want}`); };
  cmp('w',          num('w'),          k.weight);
  cmp('windowMult', num('windowMult'), k.window_mult);
  cmp('waitMult',   num('waitMult'),   k.wait_mult);
  cmp('rareMult',   num('rareMult'),   k.rare_mult);
  cmp('priceMult',  num('priceMult'),  k.price_mult);
  if (k.moon_boost !== undefined) cmp('moonBoost', num('moonBoost'), k.moon_boost);
  bads.length ? bad(k.id, bads.join(' · ')) : ok(k.id, `trọng số ${k.weight}`);
}

console.log(`\n${fail ? '❌' : '✅'} ${pass} khớp, ${fail} lệch\n`);
if (fail) {
  console.log('fishing_config.json là nguồn chuẩn — sửa HTML cho khớp, không sửa ngược.\n');
  process.exit(1);
}
