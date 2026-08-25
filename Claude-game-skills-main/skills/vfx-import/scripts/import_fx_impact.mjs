// import_fx_impact.mjs — nhập 3 texture impact GỌN từ "Visual Library/VFX" (Google Drive)
// vào game/assets/fx/, rồi vá manifest.json. Mục tiêu: cú tát có lóe va chạm "art thật" ở
// điểm contact (nova/flare/slash), additive + tint được theo độ nặng. Cố tình KHÔNG kéo cả bộ
// flipbook nặng — main giữ lean. Fail-safe: chỉ thêm asset fx.*, không đụng asset khác.
//
// Chạy: node tools/import_fx_impact.mjs
import sharp from 'sharp';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const LIB = '/Users/lehaibang/Library/CloudStorage/GoogleDrive-bang@easygoing.vn/Shared drives/Visual Library/VFX';
const OUT = path.resolve('game/assets/fx');
const MANIFEST = path.resolve('game/assets/manifest.json');
const STAMP = process.env.VFX_STAMP || new Date().toISOString();

// black-bg additive: grayscale + tăng tương phản nhẹ → tint sạch theo màu cú đánh.
const STATIC = [
  { id: 'nova',  src: 'VFX FBF/eff_nova.png',     desc: 'bùng tia radial trắng (impact core) — lõi lóe va chạm' },
  { id: 'flare', src: 'VFX FBF/impact (190).png', desc: 'lóe lens-flare nhiều tia (crit sparkle)' },
  { id: 'slash', src: 'VFX FBF/eff_slash_3.png',  desc: 'vệt chém cong trắng (slash arc) — cú nặng' },
];

async function processStatic(s) {
  const buf = await sharp(path.join(LIB, s.src))
    .resize(256, 256, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 1 } })
    .removeAlpha()           // additive: nền đen = trong, không cần alpha
    .grayscale()             // → tint sạch theo màu cú đánh
    .linear(1.18, 0)         // tăng tương phản cho rực
    .png({ compressionLevel: 9 })
    .toBuffer();
  await writeFile(path.join(OUT, s.id + '.png'), buf);
  return { id: 'fx.' + s.id, entry: {
    file: 'fx/' + s.id + '.png', category: 'fx', aspect: '1:1', blend: 'addtint',
    source: 'VisualLibrary/' + s.src, desc: s.desc, bytes: buf.length, importedAt: STAMP,
  }};
}

await mkdir(OUT, { recursive: true });
const manifest = JSON.parse(await readFile(MANIFEST, 'utf8'));
manifest.assets = manifest.assets || {};
const added = [];
for (const s of STATIC) { const r = await processStatic(s); manifest.assets[r.id] = r.entry; added.push(r); }
manifest.generator = manifest.generator || {};
manifest.generator.updatedAt = STAMP;   // cache-bust để Assets nạp ảnh mới
await writeFile(MANIFEST, JSON.stringify(manifest, null, 2));

for (const a of added) console.log(`✓ ${a.id.padEnd(10)} ${(a.entry.bytes / 1024).toFixed(1)}KB  ${a.entry.blend}`);
console.log(`\nManifest updated: +${added.length} fx assets, updatedAt=${STAMP}`);
