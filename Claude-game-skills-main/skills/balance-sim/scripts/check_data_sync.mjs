// check_data_sync.mjs — CỔNG CHỐNG DRIFT giữa nguồn canonical (data/*.json) và engine (game/js/data.js).
//
// Bối cảnh: engine KHÔNG đọc data/*.json lúc chạy (xem chú thích đầu game/js/data.js — nó là "lát cắt
// prototype"). Hai nguồn được sync TAY → rất dễ lệch khi normalize_balance.py / audit_economy.py chỉnh
// data/*.json mà engine không đổi theo (hoặc ngược lại).
//
// Tool so các trường TRÙNG CÓ GIÁ TRỊ (ảnh hưởng balance/economy):
//   • Hero: khớp theo `name` → rarity / emoji / archetype phải trùng (20 core, bỏ premium pool runtime).
//   • Economy: số match-reward (win/loss/first-win/fatality) + rate lootbox (4 bậc).
// CỐ Ý bỏ qua free-text (passive.desc, special.desc…) vì engine in HOA để nhấn mạnh → so chữ sẽ
// false-positive. Mục tiêu là bắt drift "số/cấu trúc", không phải khác biệt trình bày.
//
// Exit 1 nếu lệch (CI chặn merge), 0 nếu khớp. Canonical = data/*.json.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { HEROES, ECON } from '../game/js/data.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));

const problems = [];
const flag = (msg) => problems.push(msg);

// ---------- HEROES: 20 core, khớp theo name → rarity/emoji/archetype ----------
const jHeroes = readJson('data/heroes.json').heroes;
const coreHeroes = HEROES.filter((h) => !h.premium); // premium là pool riêng, không nằm trong data/heroes.json

if (jHeroes.length !== coreHeroes.length)
  flag(`Số hero core lệch: data/heroes.json=${jHeroes.length} vs engine=${coreHeroes.length}`);

const engByName = new Map(coreHeroes.map((h) => [h.name, h]));
const jsonNames = new Set(jHeroes.map((h) => h.name));
for (const jh of jHeroes) {
  const eh = engByName.get(jh.name);
  if (!eh) { flag(`Hero "${jh.name}" có ở data/heroes.json nhưng KHÔNG có trong engine (đổi tên?)`); continue; }
  for (const k of ['rarity', 'emoji', 'archetype'])
    if (jh[k] !== eh[k]) flag(`Hero "${jh.name}" lệch ${k}: json="${jh[k]}" ↔ engine="${eh[k]}"`);
}
for (const eh of coreHeroes)
  if (!jsonNames.has(eh.name)) flag(`Hero "${eh.name}" có trong engine nhưng KHÔNG có ở data/heroes.json`);

// ---------- ECONOMY: match rewards ----------
const econ = readJson('data/economy.json');
const mr = Object.fromEntries(econ.matchRewards.map((r) => [r.result, r]));
const cmp = (label, eng, json) => { if (eng !== json) flag(`Economy ${label} lệch: engine=${eng} ↔ json=${json}`); };
cmp('win.coin', ECON.rewards.win.coin, mr.win?.coin);
cmp('win.trophy', ECON.rewards.win.trophy, mr.win?.trophy);
cmp('loss.coin', ECON.rewards.loss.coin, mr.loss?.coin);
cmp('loss.trophy', ECON.rewards.loss.trophy, mr.loss?.trophy);
cmp('firstWinDaily.coin', ECON.rewards.firstWinDaily.coin, mr.first_win_daily?.coin);
cmp('fatality.coin', ECON.rewards.fatality.coin, mr.fatality_finish?.coin);

// ---------- LOOTBOX: rate 4 bậc (so theo thứ tự giảm dần) ----------
const eRates = ECON.lootbox.map((b) => b.rate);
const jRates = econ.lootboxRarities.map((b) => b.rate);
if (eRates.length !== jRates.length || eRates.some((r, i) => Math.abs(r - jRates[i]) > 1e-9))
  flag(`Lootbox rate lệch: engine=[${eRates.join(', ')}] ↔ json=[${jRates.join(', ')}]`);

// ---------- KẾT QUẢ ----------
if (problems.length) {
  console.log(`\n✗ DRIFT — ${problems.length} điểm lệch giữa data/*.json (canonical) và game/js/data.js (engine):\n`);
  for (const p of problems) console.log('  •', p);
  console.log('\n→ Đồng bộ lại 2 nguồn (chuẩn = data/*.json) rồi chạy lại `npm run check:sync`.');
  process.exit(1);
}
console.log(`✓ check_data_sync: KHỚP — ${coreHeroes.length} hero core (rarity/emoji/archetype) + match-reward + lootbox rate.`);
process.exit(0);
