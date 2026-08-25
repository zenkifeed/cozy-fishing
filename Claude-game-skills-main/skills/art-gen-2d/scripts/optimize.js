#!/usr/bin/env node
'use strict';
/* ============================================================
   Web-size optimisation — downscale + recompress the generated
   pack to on-screen display sizes (2K masters are ~1-2 MB each).
   Overwrites in place; filenames unchanged so manifest.json stays valid.
   Needs sharp:  npm i sharp   (or run with NODE_PATH set).
   Usage:  node optimize.js [--quality 80] [--assets <dir>]
   ============================================================ */
const fs = require('node:fs');
const path = require('node:path');
let sharp;
try { sharp = require('sharp'); }
catch { console.error('✗ sharp not found. Install it:  npm i sharp   (or set NODE_PATH).'); process.exit(1); }

const ASSETS_DEFAULT = path.resolve(__dirname, '..', '..', 'game', 'assets');
// max bounding-box (px) per category — sized for ~2-3x RETINA on a 9:16 phone
// (previous 1x sizes looked soft on high-DPI screens; doubled for the polish pass)
const MAX = { backgrounds: 1024, heroes: 1024, avatars: 512, banner: 640, trees: 640, enemies: 384, bosses: 384, pets: 320,
  equipment: 384, slots: 384, chests: 512, currencies: 384, frames: 256, dungeons: 256, tech: 256, ui: 320,
  fx: 256, textures: 512,   // textures = seamless material maps for the 3D fighters (kept larger for tiling)
  splash: 1024, bundle: 512, event: 1024 };   // promo/splash/event key art + IAP offer cards
// `anim` strips are WIDE (a row of N frames) — constrain by frame HEIGHT, not a square box.
// keyed by filename prefix; ~2x the on-screen draw height (dh) for crisp retina.
const ANIM_H = { hero: 340, enemy: 260, boss: 440 };

function parseArgs(argv) {
  const o = { quality: 80, assets: ASSETS_DEFAULT, only: null };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--quality') o.quality = parseInt(argv[++i], 10);
    else if (argv[i] === '--assets') o.assets = path.resolve(argv[++i]);
    else if (argv[i] === '--only') o.only = argv[++i].split(',').map(s => s.trim()).filter(Boolean); // categories
  }
  return o;
}

function walk(dir) {
  let out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out = out.concat(walk(p));
    else if (/\.(jpe?g|png)$/i.test(e.name)) out.push(p);
  }
  return out;
}

async function main() {
  const o = parseArgs(process.argv);
  const files = walk(o.assets);
  let before = 0, after = 0, count = 0;
  for (const f of files) {
    const cat = path.basename(path.dirname(f));
    if (o.only && !o.only.includes(cat)) continue;
    count++;
    const base = path.basename(f);
    const isPng = /\.png$/i.test(f);
    before += fs.statSync(f).size;
    let pipe = sharp(f).rotate();
    if (cat === 'anim') {
      // wide multi-frame strip → constrain the frame HEIGHT (width scales with it)
      const h = ANIM_H[base.split('_')[0]] || 320;
      pipe = pipe.resize({ height: h, fit: 'inside', withoutEnlargement: true });
    } else {
      let max = MAX[cat] || 512;
      if (cat === 'brand') max = 1024;   // key_art (9:16 store art) + app_icon (iOS needs 1024) both kept large
      pipe = pipe.resize({ width: max, height: max, fit: 'inside', withoutEnlargement: true });
    }
    pipe = isPng ? pipe.png({ compressionLevel: 9, palette: true }) : pipe.jpeg({ quality: o.quality, mozjpeg: true });
    const buf = await pipe.toBuffer();
    fs.writeFileSync(f, buf);
    after += buf.length;
  }
  const mb = n => (n / 1048576).toFixed(1);
  console.log(`Optimised ${count}${o.only ? ' (' + o.only.join(',') + ')' : '/' + files.length} files · ${mb(before)}MB → ${mb(after)}MB (${(100 * (1 - after / before)).toFixed(1)}% smaller)`);
}

main().catch(e => { console.error(e); process.exit(1); });
