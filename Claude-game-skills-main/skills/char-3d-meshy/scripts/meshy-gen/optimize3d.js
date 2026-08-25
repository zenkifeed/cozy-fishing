#!/usr/bin/env node
'use strict';
/* ============================================================
   SLAPSTICK — Meshy GLB web optimizer.

   Meshy GLBs are HUGE (meshy-6 ≈ 8–40 MB each: 4K PBR textures + dense mesh).
   This shrinks them for the web, IN PLACE (paths in index.json stay valid):
     • weld + dedup + prune  (remove redundant data)
     • textureCompress → WebP, resize to --tex (default 1024)
     • Draco geometry compression (keeps skin + animation)

   Also deletes orphaned files (old meshy-5 model.glb, un-referenced base.glb).

   Needs: @gltf-transform/core+functions+extensions, draco3dgltf, sharp.
     npm install   (already in package.json)
   Usage:
     node optimize3d.js              # optimize every glb referenced in index.json
     node optimize3d.js --tex 768    # smaller textures
     node optimize3d.js --keep-orphans
   ============================================================ */

const fs = require('node:fs');
const path = require('node:path');

let core, fns, ext, draco3d, sharp;
try {
  core = require('@gltf-transform/core');
  fns = require('@gltf-transform/functions');
  ext = require('@gltf-transform/extensions');
  draco3d = require('draco3dgltf');
  sharp = require('sharp');
} catch (e) {
  console.error('✗ Missing deps. Run:  cd tools/meshy-gen && npm install');
  console.error('  (' + e.message + ')');
  process.exit(1);
}

const ROOT = path.resolve(__dirname, '..', '..');
const ASSETS = path.join(ROOT, 'game', 'assets');
const MODELS_DIR = path.join(ASSETS, 'models');

function parseArgs(argv) {
  const o = { tex: 1024, keepOrphans: false, ids: null };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--tex') o.tex = parseInt(argv[++i], 10);
    else if (argv[i] === '--keep-orphans') o.keepOrphans = true;
    else if (argv[i] === '--id') o.ids = argv[++i].split(',').map(s => s.trim()).filter(Boolean);  // optimize ONLY these heroes (others untouched)
  }
  return o;
}

function readIndex() {
  try { return JSON.parse(fs.readFileSync(path.join(MODELS_DIR, 'index.json'), 'utf8')); } catch { return { models: {} }; }
}

async function main() {
  const o = parseArgs(process.argv);
  const idx = readIndex();
  const io = new core.NodeIO()
    .registerExtensions(ext.ALL_EXTENSIONS)
    .registerDependencies({
      'draco3d.encoder': await draco3d.createEncoderModule(),
      'draco3d.decoder': await draco3d.createDecoderModule(),
    });

  // collect every glb the index references (primary + rigged + base + animations), de-duped.
  // CHỈ giữ + tối ưu các GLB game thực sự nạp lúc chạy: primary (glb) + animations.
  // base.glb / rigged.glb là trung gian (không nạp runtime) → coi như orphan, xoá để giảm size.
  // keep = MỌI GLB game nạp (an toàn orphan + dọn index). optimizeSet = chỉ GLB cần (re)nén (lọc --id →
  // KHÔNG re-encode 29 model đã optimize, tránh diff git rác). Orphan vẫn xét theo keep=tất cả → chỉ xoá
  // base/rigged thừa, không đụng anim được tham chiếu của hero khác.
  const idSet = o.ids ? new Set(o.ids) : null;
  const keep = new Set();
  const optimizeSet = new Set();
  for (const [id, m] of Object.entries(idx.models || {})) {
    for (const f of [m.glb, ...Object.values(m.animations || {})]) {
      if (f && f.endsWith('.glb')) { keep.add(f); if (!idSet || idSet.has(id)) optimizeSet.add(f); }
    }
  }
  const glbs = optimizeSet, referenced = keep;

  let before = 0, after = 0, n = 0;
  for (const rel of glbs) {
    const file = path.join(ASSETS, rel);
    if (!fs.existsSync(file)) continue;
    const b0 = fs.statSync(file).size; before += b0;
    try {
      const doc = await io.read(file);
      await doc.transform(
        fns.weld(),
        fns.dedup(),
        fns.prune(),
        fns.textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [o.tex, o.tex] }),
        fns.draco(),
      );
      await io.write(file, doc);
      const b1 = fs.statSync(file).size; after += b1; n++;
      console.log(`✓ ${rel}  ${(b0 / 1048576).toFixed(1)}MB → ${(b1 / 1048576).toFixed(1)}MB`);
    } catch (e) {
      console.error(`✗ ${rel}  ${e.message.slice(0, 120)}`);
    }
  }

  // delete orphaned glbs in the models tree that the index doesn't reference (e.g. old meshy-5 model.glb)
  let removed = 0;
  if (!o.keepOrphans) {
    const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => {
      const p = path.join(d, e.name);
      return e.isDirectory() ? walk(p) : [p];
    });
    for (const p of walk(MODELS_DIR)) {
      if (!p.endsWith('.glb')) continue;
      const rel = path.relative(ASSETS, p);
      if (!referenced.has(rel)) { fs.unlinkSync(p); removed++; console.log(`🗑  orphan ${rel}`); }
    }
  }

  // dọn tham chiếu trung gian (base/rigged) đã xoá khỏi index
  for (const m of Object.values(idx.models || {})) {
    if (m.base && !keep.has(m.base)) m.base = null;
    if (m.riggedGlb && !keep.has(m.riggedGlb)) m.riggedGlb = null;
  }
  fs.writeFileSync(path.join(MODELS_DIR, 'index.json'), JSON.stringify(idx, null, 2) + '\n');

  const mb = x => (x / 1048576).toFixed(1);
  console.log(`\nOptimized ${n} glb · ${mb(before)}MB → ${mb(after)}MB (${before ? (100 * (1 - after / before)).toFixed(1) : 0}% smaller) · removed ${removed} orphan/intermediate(s)`);
  console.log(`Total models dir now: ${mb(walkSize(MODELS_DIR))}MB`);
}

function walkSize(d) {
  let s = 0;
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    s += e.isDirectory() ? walkSize(p) : fs.statSync(p).size;
  }
  return s;
}

main().catch(e => { console.error(e); process.exit(1); });
