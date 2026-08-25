#!/usr/bin/env node
'use strict';
/* ============================================================
   Background cutout — turn the generated flat-studio-background
   sprites into transparent PNGs (edge flood-fill + feather).

   The pack's character/icon prompts use a "flat solid pale neutral
   background", so a flood-fill from the borders (stopping at the
   subject) gives a clean alpha cut without an ML matting model.

   IDEMPOTENT BY DESIGN. An already-matted image must NEVER be cut again — re-
   flooding a transparent PNG samples meaningless (transparent) corner colours and
   can eat into the subject. Every source is checked for existing transparency
   first; anything that already looks matted is skipped unless you pass --force.
   So re-running `node cutout.js` only processes still-opaque (newly generated)
   art and leaves finished assets untouched.

   Usage:
     node cutout.js                       # default categories (skips already-matted)
     node cutout.js --cats heroes,enemies
     node cutout.js --tol 40 --keep-jpg
     node cutout.js --file equipment/helmet.png --tol 175 --force  # re-cut ONE on purpose
   Needs sharp:  npm i sharp   (or run with NODE_PATH=/path/to/node_modules)
   Updates assets/manifest.json (file: .jpg -> .png) for processed assets.
   ============================================================ */
const fs = require('node:fs');
const path = require('node:path');
let sharp;
try { sharp = require('sharp'); }
catch { console.error('✗ sharp not found. Install it:  npm i sharp   (or set NODE_PATH).'); process.exit(1); }

const ASSETS_DEFAULT = path.resolve(__dirname, '..', '..', 'game', 'assets');
// SLAPSTICK subject categories — sit on a flat pale bg so the flood-fill can matte them.
// Deliberately EXCLUDES: `textures` (seamless tiles, must stay full-frame) and
// `backgrounds`/brand.key_art (opaque scenes). `fx` is included: additive sprites render
// on black (flood-fill of the black border is harmless under additive blending), normal
// fx (sweat/tooth/slipper/confetti) genuinely need the cut. brand.app_icon is cut via the
// `brand` basename list below; brand.key_art is left opaque.
const DEFAULT_CATS = ['heroes', 'avatars', 'banner', 'equipment', 'slots', 'currencies', 'chests', 'fx'];

function parseArgs(argv) {
  const o = { cats: DEFAULT_CATS, tol: 36, feather: 40, keepJpg: false, force: false, assets: ASSETS_DEFAULT, brand: ['app_icon', 'emblem'], exclude: [], file: null };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i], next = () => argv[++i];
    if (a === '--cats') o.cats = next().split(',').map(s => s.trim()).filter(Boolean);
    else if (a === '--tol') o.tol = parseInt(next(), 10);
    else if (a === '--feather') o.feather = parseInt(next(), 10);
    else if (a === '--keep-jpg') o.keepJpg = true;
    else if (a === '--force' || a === '-f' || a === '--redo') o.force = true; // re-cut even an already-matted image (use deliberately)
    else if (a === '--exclude') o.exclude = next().split(',').map(s => s.trim()).filter(Boolean); // basenames w/o ext to skip (e.g. backgrounds in a category)
    else if (a === '--assets') o.assets = path.resolve(next());
    else if (a === '--file') o.file = next(); // re-cut ONE file (any ext, incl. .png) — for fixing a stray disc/badge background a category pass missed
  }
  return o;
}

// Fraction (0..1) of already-transparent pixels in a SOURCE file, measured BEFORE
// we touch it. A freshly generated sprite (opaque JPG, or a flat-bg PNG) reads ~0;
// an asset we already matted reads high (a big transparent border). This is the
// guard that stops us re-cutting an already-cut image.
async function sourceTransparency(file) {
  const meta = await sharp(file).metadata();
  if (!meta.hasAlpha) return 0;                       // opaque source — definitely not matted yet
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const ch = info.channels, N = info.width * info.height;
  let clear = 0;
  for (let i = 0; i < N; i++) if (data[i * ch + 3] < 16) clear++;
  return clear / N;
}
const MATTED_PCT = 0.10; // ≥10% already-transparent ⇒ treat as already cut, skip unless --force

const L1 = (r, g, b, br, bg, bb) => Math.abs(r - br) + Math.abs(g - bg) + Math.abs(b - bb);

// returns { png: Buffer, transparentPct }
async function cutout(file, tol, feather) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, ch = info.channels; // 4
  const corner = (x, y) => { const i = (y * W + x) * ch; return [data[i], data[i + 1], data[i + 2]]; };
  const cs = [corner(1, 1), corner(W - 2, 1), corner(1, H - 2), corner(W - 2, H - 2)];
  const bg = [0, 1, 2].map(k => Math.round(cs.reduce((s, c) => s + c[k], 0) / cs.length));
  const Tlo = tol, Thi = tol + feather;
  const N = W * H, visited = new Uint8Array(N), stack = [];
  for (let x = 0; x < W; x++) { stack.push(x, (H - 1) * W + x); }
  for (let y = 0; y < H; y++) { stack.push(y * W, y * W + W - 1); }
  let cleared = 0;
  while (stack.length) {
    const idx = stack.pop();
    if (visited[idx]) continue; visited[idx] = 1;
    const i = idx * ch, d = L1(data[i], data[i + 1], data[i + 2], bg[0], bg[1], bg[2]);
    if (d > Thi) continue;                      // reached the subject — stop the flood here
    data[i + 3] = d <= Tlo ? 0 : Math.round(255 * (d - Tlo) / (Thi - Tlo)); // feathered alpha
    if (data[i + 3] === 0) cleared++;
    const x = idx % W, y = (idx / W) | 0;
    if (x > 0) stack.push(idx - 1);
    if (x < W - 1) stack.push(idx + 1);
    if (y > 0) stack.push(idx - W);
    if (y < H - 1) stack.push(idx + W);
  }
  const png = await sharp(Buffer.from(data), { raw: { width: W, height: H, channels: 4 } })
    .png({ compressionLevel: 9, palette: false }).toBuffer();
  // sanity: center pixel should remain (subject not eaten)
  const ci = ((H >> 1) * W + (W >> 1)) * ch;
  return { png, transparentPct: Math.round(100 * cleared / N), centerKept: data[ci + 3] > 200 };
}

async function main() {
  const o = parseArgs(process.argv);
  const manifestPath = path.join(o.assets, 'manifest.json');
  let manifest = null;
  try { manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')); } catch {}

  // single-file mode: re-cut one image in place (handles already-PNG assets that a
  // category pass skipped, e.g. an icon the model framed on a colored disc/badge).
  if (o.file) {
    const src = path.isAbsolute(o.file) ? o.file : path.resolve(o.assets, o.file);
    // RULE: never re-matte an already-cut image. Re-flooding a transparent PNG
    // samples meaningless corners and can eat the subject — skip unless --force
    // (the deliberate "remove a leftover disc/badge" case).
    const pre = await sourceTransparency(src);
    if (pre >= MATTED_PCT && !o.force) {
      console.log(`– skip ${path.relative(o.assets, src)}: already ${Math.round(pre * 100)}% transparent (looks matted). Re-cut on purpose with --force.`);
      return;
    }
    const { png, transparentPct, centerKept } = await cutout(src, o.tol, o.feather);
    const out = src.replace(/\.jpe?g$/i, '.png');
    fs.writeFileSync(out, png);
    if (out !== src && !o.keepJpg) fs.unlinkSync(src);
    const flag = !centerKept ? ' ⚠ center cleared (lower --tol?)' : (transparentPct < 8 ? ' ⚠ little removed (raise --tol?)' : '');
    console.log(`✓ ${path.relative(o.assets, out)}  ${transparentPct}% transparent  (tol ${o.tol}, feather ${o.feather})${flag}`);
    return;
  }

  let done = 0, warn = 0, skipped = 0;
  for (const cat of o.cats) {
    const dir = path.join(o.assets, cat);
    let files;
    // include PNG sources too (some image models return PNG, not JPG). The
    // already-matted guard below keeps this idempotent, so a re-run only touches
    // still-opaque art and never double-cuts a finished asset.
    try { files = fs.readdirSync(dir).filter(f => /\.(jpe?g|png)$/i.test(f)); } catch { continue; }
    if (cat === 'brand') files = files.filter(f => o.brand.some(b => f.startsWith(b)));
    if (o.exclude.length) files = files.filter(f => !o.exclude.includes(f.replace(/\.[^.]+$/, '')));
    for (const f of files) {
      const src = path.join(dir, f);
      // RULE: exclude already-matted images (don't strip a transparent image
      // again). Opaque sources read ~0% and proceed; finished ones are skipped.
      const pre = await sourceTransparency(src);
      if (pre >= MATTED_PCT && !o.force) {
        console.log(`– skip ${cat}/${f}: already ${Math.round(pre * 100)}% transparent`);
        skipped++; continue;
      }
      const { png, transparentPct, centerKept } = await cutout(src, o.tol, o.feather);
      const outName = f.replace(/\.jpe?g$/i, '.png');
      fs.writeFileSync(path.join(dir, outName), png);
      if (!o.keepJpg && outName !== f) fs.unlinkSync(src);
      // update manifest file path (cat/name.jpg -> cat/name.png)
      if (manifest && manifest.assets) {
        for (const id of Object.keys(manifest.assets)) {
          const e = manifest.assets[id];
          if (e.file === `${cat}/${f}`) e.file = `${cat}/${outName}`;
        }
      }
      const flag = !centerKept ? ' ⚠ center cleared (raise --tol?)' : (transparentPct < 8 ? ' ⚠ little removed (raise --tol?)' : '');
      if (flag) warn++;
      console.log(`✓ ${cat}/${outName}  ${transparentPct}% transparent${flag}`);
      done++;
    }
  }
  if (manifest) fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  console.log(`\nDone: ${done} cut to transparent PNG${warn ? `, ${warn} warning(s)` : ''}${skipped ? `, ${skipped} already-matted skipped` : ''}. Manifest updated.`);
}

main().catch(e => { console.error(e); process.exit(1); });
