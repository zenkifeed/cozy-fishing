// import_vfx.mjs — chọn lọc & xử lý VFX texture từ "Visual Library" (Google Drive) vào
// game/assets/fx/, rồi vá manifest.json. Mục tiêu: bổ sung particle/flipbook đẹp cho
// skill & fatality. Fail-safe: chỉ ghi đè asset fx, không đụng asset khác.
//
// Hai lớp asset:
//  • static additive (grayscale trên nền đen) → blend 'addtint' (cộng sáng + VẪN tint được)
//  • flipbook sheet (NxM, nền trong) → blend 'normal' + meta {cols, rows, frameAspect}
//
// Chạy: node tools/import_vfx.mjs
import sharp from 'sharp';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const LIB = '/Users/lehaibang/Library/CloudStorage/GoogleDrive-bang@easygoing.vn/Shared drives/Visual Library/VFX';
const OUT = path.resolve('game/assets/fx');
const MANIFEST = path.resolve('game/assets/manifest.json');

// nguồn → (id, file, xử lý). black-bg additive: grayscale + normalise để tint sạch.
const STATIC = [
  { id: 'slash',  src: 'VFX FBF/eff_slash_3.png',     desc: 'cong lưỡi kiếm (slash arc) trắng phát sáng' },
  { id: 'nova',   src: 'VFX FBF/eff_nova.png',        desc: 'bùng tia radial trắng (impact core)' },
  { id: 'flare',  src: 'VFX FBF/impact (190).png',    desc: 'lóe sáng lens-flare nhiều tia (crit sparkle)' },
  { id: 'sparkle',src: 'VFX FBF/eff_flare_1.png',     desc: 'tia kim cương lấp lánh (twinkle)' },
  // ---- vòng 2: thêm lóe anime + vòng hào quang ----
  { id: 'animimpact', src: 'New_Texture_2025/Water/FX_TX_Animeimpact_Circular_01.png', desc: 'lóe va chạm anime 4 tia' },
  { id: 'auraring',   src: 'New_Texture_2025/Water/FX_TX_CircleGround_Buff_01.png',    desc: 'vòng hào quang (ground rune ring)' },
];

// flipbook NxM. tint=true → grayscale để tint theo màu hero (normal blend).
const SHEETS = [
  { id: 'slasharc',    src: 'New_Texture_2025/FBF_Game_1/Eff_Slash.png',   cols: 4, rows: 2, w: 1024, h: 384, tint: true,  desc: 'vệt chém cong động (anime slash)' },
  { id: 'impactburst', src: 'New_Texture_2025/FBF_Game_1/Impact_3.png',    cols: 4, rows: 2, w: 1024, h: 512, tint: true,  desc: 'bùng nổ va chạm (impact splash)' },
  { id: 'iceshatter',  src: 'New_Texture_2025/FBF_Game_1/Impact_Ice_1.png',cols: 3, rows: 3, w: 768,  h: 768, tint: false, desc: 'băng vỡ tinh thể (frostbite)' },
  // ---- vòng 2: nguyên tố (lửa / chém xoáy / lốc / lửa cuộn / vòng phép) ----
  { id: 'fireburst', src: 'New_Texture_2025/Fire/FX_TX_Fire_RadialFire_01_3x4.png', cols: 3, rows: 4, w: 768,  h: 1024, tint: true,  desc: 'nổ lửa lan tròn (radial fire)' },
  { id: 'spinslash', src: 'New_Texture_2025/Water/FX_TX_CicularSlash_4x4_01.png',   cols: 4, rows: 4, w: 1024, h: 1024, tint: true,  desc: 'chém xoáy vòng (spin slash)' },
  { id: 'tornado',   src: 'New_Texture_2025/FBF_Game_1/Tornado_1.png',              cols: 3, rows: 3, w: 576,  h: 576,  tint: true,  desc: 'lốc xoáy (tornado)' },
  { id: 'firewave',  src: 'New_Texture_2025/Fire/FX_TX_Fire_Fireloop_01_4x4.png',   cols: 4, rows: 4, w: 1024, h: 1024, tint: true,  desc: 'ngọn lửa cuộn (fire loop)' },
  { id: 'magicring', src: 'New_Texture_2025/FBF_Game_1/OrcLeader_Circle.png',       cols: 5, rows: 3, w: 1280, h: 288,  tint: false, desc: 'vòng phép vàng lan dưới chân (ground ring)' },
];

async function processStatic(s) {
  const buf = await sharp(path.join(LIB, s.src))
    .resize(256, 256, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 1 } })
    .removeAlpha()                       // additive: nền đen = trong suốt, không cần alpha
    .grayscale()                         // → tint sạch theo màu hero
    .linear(1.15, 0)                     // tăng tương phản nhẹ cho rực
    .png({ compressionLevel: 9 })
    .toBuffer();
  await writeFile(path.join(OUT, s.id + '.png'), buf);
  return { id: 'fx.' + s.id, entry: {
    file: 'fx/' + s.id + '.png', category: 'fx', aspect: '1:1', blend: 'addtint',
    source: 'VisualLibrary/' + s.src, desc: s.desc, bytes: buf.length, importedAt: STAMP,
  }};
}

async function processSheet(s) {
  let img = sharp(path.join(LIB, s.src)).resize(s.w, s.h, { fit: 'fill' });
  if (s.tint) img = img.grayscale().linear(1.1, 0);   // grayscale → normal-blend tint được
  const buf = await img.ensureAlpha().png({ compressionLevel: 9 }).toBuffer();
  await writeFile(path.join(OUT, s.id + '.png'), buf);
  const frameAspect = (s.w / s.cols) / (s.h / s.rows);
  return { id: 'fx.' + s.id, entry: {
    file: 'fx/' + s.id + '.png', category: 'fxsheet', blend: s.tint ? 'sheet-tint' : 'sheet',
    cols: s.cols, rows: s.rows, frames: s.cols * s.rows, frameAspect: +frameAspect.toFixed(3),
    source: 'VisualLibrary/' + s.src, desc: s.desc, bytes: buf.length, importedAt: STAMP,
  }};
}

// flipbook GHÉP từ thư mục frame rời (NxM theo thứ tự tên). Dùng cho sét: eff_electric_landing_1
// là 9 frame bolt giáng xuống → ghép 3x3, grayscale → tint điện (cyan/vàng).
const FRAMESHEETS = [
  { id: 'lightning', dir: 'VFX FBF/eff_electric_landing_1', cols: 3, rows: 3, frame: 192, tint: true, desc: 'tia sét giáng xuống (lightning strike)' },
];

async function processFrameSheet(s) {
  const dir = path.join(LIB, s.dir);
  const { readdir } = await import('node:fs/promises');
  const all = (await readdir(dir)).filter(f => f.endsWith('.png')).sort();
  const FS = s.frame, comps = [];
  for (let i = 0; i < Math.min(all.length, s.cols * s.rows); i++) {
    let img = sharp(path.join(dir, all[i])).resize(FS, FS, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } });
    if (s.tint) img = img.grayscale();
    comps.push({ input: await img.toBuffer(), left: (i % s.cols) * FS, top: ((i / s.cols) | 0) * FS });
  }
  const buf = await sharp({ create: { width: s.cols * FS, height: s.rows * FS, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(comps).png({ compressionLevel: 9 }).toBuffer();
  await writeFile(path.join(OUT, s.id + '.png'), buf);
  return { id: 'fx.' + s.id, entry: {
    file: 'fx/' + s.id + '.png', category: 'fxsheet', blend: s.tint ? 'sheet-tint' : 'sheet',
    cols: s.cols, rows: s.rows, frames: s.cols * s.rows, frameAspect: 1,
    source: 'VisualLibrary/' + s.dir + ' (ghép frame)', desc: s.desc, bytes: buf.length, importedAt: STAMP,
  }};
}

const STAMP = process.env.VFX_STAMP || '2026-06-17T00:00:00.000Z';

const manifest = JSON.parse(await readFile(MANIFEST, 'utf8'));
manifest.assets = manifest.assets || {};
const added = [];
for (const s of STATIC) { const r = await processStatic(s); manifest.assets[r.id] = r.entry; added.push(r); }
for (const s of SHEETS) { const r = await processSheet(s);  manifest.assets[r.id] = r.entry; added.push(r); }
for (const s of FRAMESHEETS) { const r = await processFrameSheet(s); manifest.assets[r.id] = r.entry; added.push(r); }
// đẩy mốc updatedAt để Assets cache-bust nạp ảnh mới
manifest.generator = manifest.generator || {};
manifest.generator.updatedAt = STAMP;
await writeFile(MANIFEST, JSON.stringify(manifest, null, 2));

for (const a of added) console.log(`✓ ${a.id.padEnd(14)} ${(a.entry.bytes/1024).toFixed(1)}KB  ${a.entry.cols ? a.entry.cols + 'x' + a.entry.rows + ' sheet' : 'static ' + a.entry.blend}`);
console.log(`\nManifest updated: +${added.length} fx assets, updatedAt=${STAMP}`);
