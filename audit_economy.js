/* ============================================================
   audit_economy.js — cổng kiểm tra tính toàn vẹn của kinh tế
   Chạy:  node audit_economy.js      (exit 1 nếu có vi phạm)
   ------------------------------------------------------------
   Bất biến kiểm tra:
     1. Mọi tiền tệ phải có ≥1 NGUỒN THU và ≥1 NGUỒN TIÊU.
     2. Nguồn thu VÔ HẠN phải đi kèm nguồn tiêu VÔ HẠN — nếu không,
        cuối game tiền tệ đó thành vô nghĩa (tích mãi không tiêu được).
     3. Mọi cổng tiến trình phải mở được bằng đường không-Legendary,
        nếu không sẽ khoá chết người chơi.
   ============================================================ */
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, 'cozy_fishing_v17.html'), 'utf8');
const js = html.match(/<script>([\s\S]*)<\/script>/)[1];

/* ---------- rút dữ liệu thật từ bản dựng ---------- */
const blockOf = name => js.match(new RegExp(`const ${name}\\s*=\\s*\\[([\\s\\S]*?)\\n\\];`))[1];
const objOf   = name => js.match(new RegExp(`const ${name}\\s*=\\s*\\{([\\s\\S]*?)\\};`))[1];
const evalArr = name => Function(`"use strict";return [${blockOf(name)}]`)();
const evalObj = name => Function(`"use strict";return {${objOf(name)}}`)();

const FISH        = evalArr('FISH');
const CARD_POOL   = evalArr('CARD_POOL');
const DECOR       = evalArr('DECOR');
const CONSUMABLES = evalArr('CONSUMABLES');
const LV_COST     = evalObj('LV_COST');
const LV_SCRAP    = evalObj('LV_SCRAP');
const SCRAP_CARD  = evalObj('SCRAP_FROM_CARD');

let fail = 0;
const line = (s = '') => console.log(s);
const PASS = (m, d) => line(`  ✅ ${m}${d ? '  — ' + d : ''}`);
const FAIL = (m, d) => { fail++; line(`  ❌ ${m}${d ? '  — ' + d : ''}`); };

/* ============================================================
   1. Bảng nguồn thu / nguồn tiêu
   ============================================================ */
const SLOTS = 6;
const tiers = ['Common', 'Rare', 'Epic', 'Legendary'];

// tổng tiêu Coin nếu mua sạch mọi thứ mua được bằng Coin
const coinCards   = CARD_POOL.filter(c => c.price).reduce((a, c) => a + c.price, 0);
const coinDecor   = DECOR.reduce((a, d) => a + d.price, 0);
const coinUpgrade = tiers.reduce((a, t) => a + (LV_COST[t][1] + LV_COST[t][2]) * SLOTS, 0);

// Trophy: nguồn thu và nguồn tiêu
const trophyFirst  = FISH.reduce((a, f) => a + f.trophyFirst, 0);
const trophySink   = CARD_POOL.filter(c => c.trophy).reduce((a, c) => a + c.trophy, 0);

// Scrap: nguồn thu (tách thẻ, hữu hạn) và nguồn tiêu (nâng cấp, hữu hạn)
const scrapFromDismantle = (SCRAP_CARD.Common + SCRAP_CARD.Rare + SCRAP_CARD.Epic) * SLOTS;
const scrapSink = tiers.reduce((a, t) => a + (LV_SCRAP[t][1] + LV_SCRAP[t][2]) * SLOTS, 0);

const CURRENCIES = [
  {
    name: 'Coin 🪙',
    sources: [
      { what: 'Bán cá', infinite: true },
    ],
    sinks: [
      { what: `Thẻ Rare+Epic (${coinCards})`, infinite: false },
      { what: `Nâng cấp thẻ (${coinUpgrade})`, infinite: false },
      { what: `Decor (${coinDecor})`, infinite: false },
      { what: `Thẻ tức thời (${CONSUMABLES[0].price}/lần)`, infinite: true },
    ],
  },
  {
    name: 'Trophy 🏆',
    sources: [
      { what: `Lần đầu bắt mỗi loài (${trophyFirst})`, infinite: false },
      { what: 'Mốc mỗi 10 con cùng loài', infinite: true },
    ],
    sinks: [
      { what: `6 thẻ Legendary (${trophySink})`, infinite: false },
      { what: `Thẻ Master's Focus (${(CONSUMABLES.find(c=>c.cur==="trophy")||{}).price}/lần)`, infinite: true },
    ],
  },
  {
    name: 'Tackle Scrap 🔩',
    sources: [
      { what: `Tách thẻ khi lên bậc (${scrapFromDismantle})`, infinite: false },
      { what: 'Rơi ra khi câu cá', infinite: true },
    ],
    sinks: [
      { what: `Nâng cấp thẻ (${scrapSink})`, infinite: false },
      { what: `Chế thẻ tức thời (${CONSUMABLES.filter(c=>c.cur==="scrap").map(c=>c.price).join("/")} mỗi lần)`, infinite: true },
    ],
  },
];

line('\n══ 1. Mọi tiền tệ có nguồn thu và nguồn tiêu? ══\n');
for (const c of CURRENCIES) {
  if (!c.sources.length)      FAIL(`${c.name} không có nguồn thu`);
  else if (!c.sinks.length)   FAIL(`${c.name} không có nguồn tiêu`);
  else PASS(`${c.name}`, `${c.sources.length} nguồn thu · ${c.sinks.length} nguồn tiêu`);
}

line('\n══ 2. Nguồn thu vô hạn có nguồn tiêu vô hạn không? ══');
line('   (thu vô hạn + tiêu hữu hạn = cuối game tiền tệ đó thành vô nghĩa)\n');
for (const c of CURRENCIES) {
  const srcInf  = c.sources.some(s => s.infinite);
  const sinkInf = c.sinks.some(s => s.infinite);
  if (!srcInf)            PASS(`${c.name}`, 'nguồn thu hữu hạn — không tích vô hạn được');
  else if (sinkInf)       PASS(`${c.name}`, 'thu vô hạn ↔ tiêu vô hạn, cân');
  else {
    const total = c.sinks.reduce((a, s) => a + (+(s.what.match(/\((\d+)/) || [])[1] || 0), 0);
    FAIL(`${c.name}`, `thu VÔ HẠN nhưng tiêu chỉ ${total} rồi hết — sau đó tích mãi không tiêu được`);
  }
}

line('\n══ 3. Chuỗi tiến trình có chỗ nào khoá chết không? ══');
line('   (gate sau Legendary KHÔNG phải lỗi — lỗi là khi Legendary lại cần');
line('    chính con cá mà nó gate, tức phụ thuộc vòng tròn)\n');

const SLOTS_ALL = ['Cần', 'Dây', 'Lưỡi', 'Mồi', 'Reel', 'Bùa'];
const LV3 = 1.4;
const lineOf = cards => cards.reduce((a, c) => a + Math.round((c.LineStrength || 0) * LV3), 0);

// Chặng 1: chỉ dùng thứ mua được bằng Coin (Common→Epic), nâng hết Lv3
const coinOnly = SLOTS_ALL.map(s =>
  CARD_POOL.filter(c => c.slot === s && c.price !== undefined)
           .sort((a, b) => (b.LineStrength || 0) - (a.LineStrength || 0))[0]);
const lineStage1 = lineOf(coinOnly);
const reach1 = FISH.filter(f => f.line <= lineStage1);

// Trophy kiếm được CHỈ từ những loài ở chặng 1
const trophyStage1 = reach1.reduce((a, f) => a + f.trophyFirst, 0);

/* Chặng 2: với ngần ấy Trophy, CÓ CÁCH NÀO mua thẻ Legendary để đủ dây không?
   Duyệt hết 2^6 tổ hợp thay-thế thay vì mua tham lam theo giá rẻ nhất. Câu hỏi
   của cổng này là "có tồn tại đường đi", còn mua tham lam chỉ trả lời được "một
   đường đi tuỳ ý có tới không" — hai câu khác nhau, và sự khác nhau đó đã báo
   động giả một lần: khi Precision Reel được thêm +2 Line Strength (v0.6.2) nó
   thành thẻ Legendary rẻ nhất-có-dây, nên bản tham lam đốt sạch ngân sách vào
   cái +2 thay vì cuộn dây +16, rồi kết luận cá trăng bị khoá chết. Không hề:
   mua Titanium Weave Line (36🏆 trong ngân sách 46🏆) là đủ 28 ngay từ Lv2.  */
const legBySlot = SLOTS_ALL.map(s => CARD_POOL.find(c => c.slot === s && c.trophy));
let lineStage2 = lineOf(coinOnly), best2 = coinOnly, bought = [];
for (let mask = 0; mask < (1 << SLOTS_ALL.length); mask++) {
  const pick = SLOTS_ALL.map((s, i) => ((mask >> i) & 1) && legBySlot[i] ? legBySlot[i] : coinOnly[i]);
  const cost = pick.filter(c => c.trophy).reduce((a, c) => a + c.trophy, 0);
  if (cost > trophyStage1) continue;
  const ln = lineOf(pick);
  if (ln > lineStage2) { lineStage2 = ln; best2 = pick; bought = pick.filter(c => c.trophy); }
}
const reach2 = FISH.filter(f => f.line <= lineStage2);

line(`   Chặng 1 (chỉ Coin, Lv3):     Line ${lineStage1} → ${reach1.map(f => f.vi).join(', ')}`);
line(`   Trophy kiếm được ở chặng 1:  ${trophyStage1} 🏆`);
line(`   Chặng 2 (cách tốt nhất trong ngân sách: mua ${bought.map(c => c.n).join(' + ') || '—'}): Line ${lineStage2} → ${reach2.map(f => f.vi).join(', ')}\n`);

reach2.length === FISH.length
  ? PASS('Mọi loài cá đều tới được', `${reach2.length}/${FISH.length} loài`)
  : FAIL('KHOÁ CHẾT: có loài không bao giờ câu được',
         'kẹt: ' + FISH.filter(f => f.line > lineStage2).map(f => `${f.vi} (cần ${f.line})`).join(', '));

/* ============================================================ */
line(`\n${fail ? '❌' : '✅'} ${CURRENCIES.length * 2 + 1} kiểm tra, ${fail} vi phạm\n`);
process.exit(fail ? 1 : 0);
