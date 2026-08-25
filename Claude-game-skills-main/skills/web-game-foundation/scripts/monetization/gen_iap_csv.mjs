#!/usr/bin/env node
// gen_iap_csv.mjs — sinh CSV danh mục IAP để khai báo lên App Store Connect.
//
// NGUỒN CHÂN LÝ: game/js/monetize.js (IAP_PRODUCTS + IAP_SUBS — gói hero sinh động từ PREMIUM_HEROES).
// → Chỉ sửa giá/tên/quà ở monetize.js rồi chạy lại `npm run iap:csv`; CSV luôn khớp code.
//
// Cột bám đúng các trường App Store Connect cần khi tạo In-App Purchase / Subscription:
//   Type · Reference Name · Product ID · Price (USD) · Display Name · Description ·
//   Subscription Group · Duration · Grant (ghi chú nội bộ / Review Notes).
//
// ⚠️ GIỚI HẠN ASC: Display Name ≤ 30 ký tự, Description ≤ 45 ký tự — script cảnh báo nếu vượt.
//    ASC dùng "price point" theo vùng, không nhập USD trực tiếp → cột Price (USD) là MỐC để chọn tier.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { IAP_PRODUCTS, IAP_SUBS } from '../game/js/monetize.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'iap_appstore.csv');

// kind nội bộ → loại sản phẩm App Store Connect
const TYPE = {
  consumable:    'Consumable',
  nonconsumable: 'Non-Consumable',
  subscription:  'Auto-Renewable Subscription',
};

// chu kỳ ISO-8601 → nhãn thời lượng ASC
const DURATION = { P1W: '1 Week', P1M: '1 Month', P2M: '2 Months', P3M: '3 Months', P6M: '6 Months', P1Y: '1 Year' };

// tóm tắt "grant" thành chuỗi đọc được (ghi chú nội bộ + gợi ý Review Notes cho Apple)
function grantText(g = {}) {
  const parts = [];
  if (g.gem)         parts.push(`${g.gem.toLocaleString('en-US')} gem`);
  if (g.coin)        parts.push(`${g.coin.toLocaleString('en-US')} coin`);
  if (g.box)         parts.push(`hộp ${g.box}`);
  if (g.removeAds)   parts.push('gỡ quảng cáo');
  if (g.passPremium) parts.push('mở Premium Battle Pass (mùa hiện tại)');
  if (g.vipDailyGem) parts.push(`+${g.vipDailyGem} gem/ngày`);
  if (g.heroes && g.heroes.length) parts.push(`mở khoá ${g.heroes.length} đấu thủ premium`);
  return parts.join(' + ') || '—';
}

// nhãn "lần mua" để ghi chú (consumable mua-1-lần / theo mùa / thường)
function buyNote(p) {
  if (p.kind === 'subscription') return 'tự gia hạn';
  if (p.oneTime)  return 'MUA 1 LẦN';
  if (p.seasonal) return 'theo mùa';
  if (p.kind === 'nonconsumable') return 'vĩnh viễn';
  return 'mua lại được';
}

// Description NGẮN hợp App Store Connect (≤45 ký tự). Tự dựng từ quà/loại gói; cắt an toàn nếu lỡ dài.
function shortDesc(p) {
  const g = p.grant || {};
  const n = (x) => x.toLocaleString('en-US');
  let s;
  if (p.kind === 'subscription')        s = `Mỗi ngày +${g.vipDailyGem}💎, gỡ QC, +10% coin.`;
  else if (g.removeAds && !p.seasonal)  s = `Tắt banner & QC chen${g.gem ? ` + ${n(g.gem)}💎` : ''}.`;
  else if (g.passPremium)               s = 'Mở track Premium Battle Pass mùa này.';
  else if (g.heroes && g.heroes.length > 1) s = `Trọn bộ ${g.heroes.length} đấu thủ + ${n(g.gem)}💎 + hộp.`;
  else if (g.heroes && g.heroes.length === 1) s = `Mở khoá ${p.name.replace(/^Gói\s+/, '')} + ${n(g.gem)}💎.`;
  else { // gói gem / starter — liệt kê quà gọn
    const t = [];
    if (g.gem)  t.push(`${n(g.gem)}💎`);
    if (g.coin) t.push(`${n(g.coin)}🪙`);
    if (g.box)  t.push(`hộp ${g.box}`);
    s = t.join(' + ') + (p.bonusPct ? ` (+${p.bonusPct}% bonus)` : '') + (p.oneTime ? ' · 1 lần' : '');
  }
  return s.length > 45 ? s.slice(0, 44).trimEnd() + '…' : s;
}

// escape 1 ô CSV (RFC 4180): bọc nháy kép nếu chứa , " xuống dòng; nhân đôi nháy kép bên trong.
const cell = (v) => {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const row = (arr) => arr.map(cell).join(',');

const HEADERS = [
  'Type', 'Reference Name', 'Product ID', 'Price (USD)', 'Display Name',
  'Description (ASC ≤45)', 'Subscription Group', 'Duration', 'Grant (Review Notes)',
  'Note', 'Marketing Copy (in-game)',
];

const all = [...IAP_PRODUCTS, ...IAP_SUBS];
const lines = [row(HEADERS)];
const warnings = [];

for (const p of all) {
  const displayName = p.name;
  const descAsc = shortDesc(p);
  const marketing = p.desc || '';
  if (displayName.length > 30) warnings.push(`Display Name >30: "${displayName}" (${displayName.length}) · ${p.id}`);
  if (descAsc.length > 45)     warnings.push(`Description >45: "${descAsc}" (${descAsc.length}) · ${p.id}`);

  lines.push(row([
    TYPE[p.kind] || p.kind,
    p.name,                                  // Reference Name (nội bộ, ≤64)
    p.id,
    p.priceUSD.toFixed(2),
    displayName,
    descAsc,
    p.group || '',                           // chỉ subscription
    p.period ? (DURATION[p.period] || p.period) : '',
    grantText(p.grant),
    buyNote(p),
    marketing,
  ]));
}

writeFileSync(OUT, lines.join('\n') + '\n', 'utf8');

console.log(`[iap:csv] ✓ ${all.length} sản phẩm → ${OUT}`);
console.log(`          consumable/nonconsumable: ${IAP_PRODUCTS.length} · subscription: ${IAP_SUBS.length}`);
if (warnings.length) {
  console.log(`\n[iap:csv] ⚠️ ${warnings.length} cảnh báo độ dài (ASC sẽ cắt — chỉnh tên/desc ngắn lại):`);
  warnings.forEach(w => console.log('   - ' + w));
} else {
  console.log('          (không có cảnh báo độ dài Display Name/Description)');
}
