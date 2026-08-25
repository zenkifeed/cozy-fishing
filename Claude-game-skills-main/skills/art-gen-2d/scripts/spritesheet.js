#!/usr/bin/env node
'use strict';
/* ============================================================
   Stickman Chopper — ANIMATION SPRITE-STRIP generator

   Turns each character's existing single-pose sprite into a multi-frame
   animation strip the game's SpriteAnim runtime plays.

   Pipeline per (subject, action):
     1. read the existing sprite (heroes/<k>.png, enemies/<slug>.png, …) and
        pass it to Gemini as a REFERENCE IMAGE so the generated frames keep the
        exact same character (outfit, colors, proportions, art style).
     2. ask for a horizontal strip of N evenly-spaced frames of that action.
     3. cut out the flat pale background (edge flood-fill), trim to content,
        and write a clean uniform strip to game/assets/anim/<file>.png.
     4. record { file, frames, fps, loop } in game/assets/manifest.json under
        id  anim.<subject>.<action>  (e.g. anim.hero.wood_warden.chop).

   The raw model output is also saved to .work/<id>.png for inspection — if a
   strip's frames come out uneven, just regenerate that one id with --force.

   Usage:
     node spritesheet.js --list
     node spritesheet.js --id hero.wood_warden.chop --force      # one (validate)
     node spritesheet.js --only heroes
     node spritesheet.js                                          # all missing
   Needs sharp:  npm i sharp
   ============================================================ */

const fs = require('node:fs');
const path = require('node:path');
let sharp;
try { sharp = require('sharp'); }
catch { console.error('✗ sharp not found. Install it:  npm i sharp'); process.exit(1); }
const { generateWithRetry } = require('./gemini');
const DATA = require(path.join(__dirname, '..', '..', 'game', 'js', 'data.js'));

const ASSETS = path.resolve(__dirname, '..', '..', 'game', 'assets');
const ANIM_DIR = path.join(ASSETS, 'anim');
const WORK_DIR = path.join(__dirname, '.work');
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

/* ---------- tiny .env loader (KEY=VALUE; never overrides real env) ---------- */
function loadEnv() {
  let text; try { text = fs.readFileSync(path.join(__dirname, '.env'), 'utf8'); } catch { return; }
  for (const raw of text.split('\n')) {
    const line = raw.trim(); if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('='); if (eq < 0) continue;
    const k = line.slice(0, eq).trim(); let v = line.slice(eq + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (k && !(k in process.env)) process.env[k] = v;
  }
}

/* ---------- shared style + pose language ---------- */
const STYLE = [
  'clean modern 2D mobile-game character art, bold confident dark outlines, soft cel shading',
  'side view, character faces RIGHT; align every frame to the SAME invisible feet baseline (same standing height)',
  'flat solid pale neutral background (easy to cut out)',
  'CRITICAL: draw ONLY the character — absolutely NO ground line, NO floor, NO horizon line, NO platform, NO drop shadow, NO grid, NO frame borders, NO vertical or horizontal divider/separator lines or bars between frames, NO text or numbers; the background between, under and around every frame must be completely empty and identical',
].join(', ');

const stripPreamble = (frames) =>
  `Use the SAME character shown in the reference image — identical outfit, colours, proportions and art style. ` +
  `Produce ONE horizontal sprite strip: a SINGLE straight horizontal ROW of EXACTLY ${frames} frames read left-to-right. ` +
  `Do NOT arrange them as a grid and do NOT stack into a second row — one row only, wide and short. ` +
  `Equal spacing, each frame the full character centered in its own equal-width cell, ` +
  `with a clear empty background gap separating every frame (frames must NOT touch or overlap, and nothing may connect them). `;

/* per-action pose scripts */
const HERO_ACTIONS = {
  chop: { frames: 6, fps: 14, loop: true, dh: 138,
    poses: 'a smooth axe-chop attack loop: (1) ready stance, axe resting at side; (2) wind up, axe drawn back; ' +
      '(3) axe raised high overhead, body coiled; (4) fast downward swing, axe mid-arc; ' +
      '(5) IMPACT — axe struck down low in front, body lunged forward, weight on front foot; (6) recoiling back toward the ready stance' },
  walk: { frames: 6, fps: 12, loop: true, dh: 138,
    poses: 'a smooth side-view walk/run cycle: alternating leg contact → passing → push-off across the 6 frames, ' +
      'arms swinging naturally counter to the legs, a slight up-down body bob, axe carried over the shoulder' },
};
const ENEMY_ACTION = { frames: 4, fps: 8, loop: true, dh: 88,
  poses: 'a gentle idle / menacing-hover loop: subtle breathing scale, a slow side-to-side sway and small limb/branch movement, ' +
    'eyes glowing — front-facing, centered, same baseline in every frame' };
const BOSS_ACTION = { frames: 4, fps: 7, loop: true, dh: 132,
  poses: 'a heavy idle loop for a big boss: slow breathing, weighty sway and a small menacing shoulder/arm motion, ' +
    'eyes glowing — front-facing, centered, same baseline in every frame' };

/* ---------- build the spec list from game data ---------- */
function buildSpecs() {
  const specs = [];
  const HERO_FLAVOR = {
    Balanced: 'a well-rounded woodsman with a sturdy axe', Damage: 'a brawny powerhouse with a massive iron great-axe',
    Speed: 'a lean nimble fighter with twin hatchets', Income: 'a flashy merchant-warrior with an ornate golden axe',
    'Endgame Flex': 'a master blacksmith hero with a glowing forged great-axe',
  };
  for (const h of DATA.HEROES) {
    for (const [action, a] of Object.entries(HERO_ACTIONS)) {
      specs.push({
        id: `anim.hero.${h.key}.${action}`, subject: 'heroes', action, key: h.key,
        ref: `heroes/${h.key}.png`, file: `anim/hero_${h.key}_${action}.png`,
        frames: a.frames, fps: a.fps, loop: a.loop, dh: a.dh,
        prompt: `${STYLE}. ${stripPreamble(a.frames)}The character is ${HERO_FLAVOR[h.role] || 'a heroic lumberjack'} ("${h.name}"). The animation is ${a.poses}.`,
      });
    }
  }
  for (const th of DATA.CH_THEME) {
    const k = slug(th.theme);
    specs.push({
      id: `anim.enemy.${k}.idle`, subject: 'enemies', action: 'idle', key: k,
      ref: `enemies/${k}.png`, file: `anim/enemy_${k}_idle.png`,
      frames: ENEMY_ACTION.frames, fps: ENEMY_ACTION.fps, loop: ENEMY_ACTION.loop, dh: ENEMY_ACTION.dh,
      prompt: `${STYLE.replace('side view, character faces RIGHT, ', '')}. ${stripPreamble(ENEMY_ACTION.frames)}The creature is the monster from the reference. The animation is ${ENEMY_ACTION.poses}.`,
    });
    specs.push({
      id: `anim.boss.${k}.idle`, subject: 'bosses', action: 'idle', key: k,
      ref: `bosses/${k}.png`, file: `anim/boss_${k}_idle.png`,
      frames: BOSS_ACTION.frames, fps: BOSS_ACTION.fps, loop: BOSS_ACTION.loop, dh: BOSS_ACTION.dh,
      prompt: `${STYLE.replace('side view, character faces RIGHT, ', '')}. ${stripPreamble(BOSS_ACTION.frames)}The boss is the large monster from the reference. The animation is ${BOSS_ACTION.poses}.`,
    });
  }
  return specs;
}

/* ============================================================
   IMAGE PROCESSING — cut out flat background, trim, write uniform strip
   ============================================================ */
const L1 = (r, g, b, br, bg, bb) => Math.abs(r - br) + Math.abs(g - bg) + Math.abs(b - bb);

// flood-fill the flat pale background from the image borders → RGBA with alpha
async function cutoutRGBA(buf, tol = 42, feather = 44) {
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, ch = info.channels;
  const corner = (x, y) => { const i = (y * W + x) * ch; return [data[i], data[i + 1], data[i + 2]]; };
  const cs = [corner(1, 1), corner(W - 2, 1), corner(1, H - 2), corner(W - 2, H - 2)];
  const bg = [0, 1, 2].map(k => Math.round(cs.reduce((s, c) => s + c[k], 0) / cs.length));
  const Tlo = tol, Thi = tol + feather, N = W * H, visited = new Uint8Array(N), stack = [];
  for (let x = 0; x < W; x++) { stack.push(x, (H - 1) * W + x); }
  for (let y = 0; y < H; y++) { stack.push(y * W, y * W + W - 1); }
  while (stack.length) {
    const idx = stack.pop(); if (visited[idx]) continue; visited[idx] = 1;
    const i = idx * ch, d = L1(data[i], data[i + 1], data[i + 2], bg[0], bg[1], bg[2]);
    if (d > Thi) continue;
    data[i + 3] = d <= Tlo ? 0 : Math.round(255 * (d - Tlo) / (Thi - Tlo));
    const x = idx % W, y = (idx / W) | 0;
    if (x > 0) stack.push(idx - 1); if (x < W - 1) stack.push(idx + 1);
    if (y > 0) stack.push(idx - W); if (y < H - 1) stack.push(idx + W);
  }
  return { data, W, H, ch };
}

// column has any opaque-ish pixel?
function colsWithContent({ data, W, H, ch }, aThresh = 24) {
  const cols = new Uint8Array(W);
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) { if (data[(y * W + x) * ch + 3] > aThresh) { cols[x] = 1; break; } }
  return cols;
}
function rowsWithContent({ data, W, H, ch }, aThresh = 24) {
  const rows = new Uint8Array(H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (data[(y * W + x) * ch + 3] > aThresh) { rows[y] = 1; break; } }
  return rows;
}
const firstLast = (arr) => { let a = -1, b = -1; for (let i = 0; i < arr.length; i++) if (arr[i]) { if (a < 0) a = i; b = i; } return [a, b]; };

// runs of `true` in a 1-D mask, separated by gaps ≥ minGap, each run ≥ minRun
function detectRuns(mask, total, minGapFrac, minRunFrac) {
  const minGap = Math.max(3, Math.round(total * minGapFrac));
  const minRun = Math.max(2, Math.round(total * minRunFrac));
  const runs = []; let s = -1, gap = 0;
  for (let i = 0; i < total; i++) {
    if (mask[i]) { if (s < 0) s = i; gap = 0; }
    else if (s >= 0) { gap++; if (gap >= minGap) { runs.push([s, i - gap + 1]); s = -1; gap = 0; } }
  }
  if (s >= 0) runs.push([s, total - 1]);
  return runs.filter(([a, b]) => b - a + 1 >= minRun);
}
// columns with content, restricted to a vertical band [by0,by1]
function colsInBand(data, W, ch, by0, by1, aThresh = 24) {
  const cols = new Uint8Array(W);
  for (let x = 0; x < W; x++) for (let y = by0; y <= by1; y++) { if (data[(y * W + x) * ch + 3] > aThresh) { cols[x] = 1; break; } }
  return cols;
}

// connected components (4-connectivity, alpha>thresh) within a vertical band [by0,by1]
function componentsInBand(data, W, ch, by0, by1, aThresh = 24, minArea = 80) {
  const bh = by1 - by0 + 1, seen = new Uint8Array(W * bh);
  const A = (x, y) => data[(y * W + x) * ch + 3] > aThresh;
  const li = (x, y) => (y - by0) * W + x;
  const comps = [];
  for (let sy = by0; sy <= by1; sy++) for (let sx = 0; sx < W; sx++) {
    if (seen[li(sx, sy)] || !A(sx, sy)) continue;
    let minX = sx, maxX = sx, minY = sy, maxY = sy, area = 0, sumx = 0;
    const st = [sx, sy]; seen[li(sx, sy)] = 1;
    while (st.length) {
      const y = st.pop(), x = st.pop();
      area++; sumx += x;
      if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (x > 0 && !seen[li(x - 1, y)] && A(x - 1, y)) { seen[li(x - 1, y)] = 1; st.push(x - 1, y); }
      if (x < W - 1 && !seen[li(x + 1, y)] && A(x + 1, y)) { seen[li(x + 1, y)] = 1; st.push(x + 1, y); }
      if (y > by0 && !seen[li(x, y - 1)] && A(x, y - 1)) { seen[li(x, y - 1)] = 1; st.push(x, y - 1); }
      if (y < by1 && !seen[li(x, y + 1)] && A(x, y + 1)) { seen[li(x, y + 1)] = 1; st.push(x, y + 1); }
    }
    if (area >= minArea) comps.push({ minX, maxX, minY, maxY, cx: sumx / area, area });
  }
  // drop specks: keep blobs that are a real fragment relative to the biggest one
  // (a body is huge, an axe/glow is a few %, cutout noise is well under 1%).
  const maxA = comps.reduce((m, c) => Math.max(m, c.area), 0);
  return comps.filter(c => c.area >= Math.max(minArea, maxA * 0.015));
}

// split blobs into k frames at the (k-1) largest horizontal gaps; returns k union
// bboxes (a stray motion axe joins its nearest body), or null if frames are merged
function groupByGaps(comps, k) {
  if (comps.length < k) return null;
  comps = comps.slice().sort((a, b) => a.cx - b.cx);
  const gaps = [];
  for (let i = 1; i < comps.length; i++) gaps.push({ i, gap: comps[i].minX - comps[i - 1].maxX });
  const cuts = new Set(gaps.sort((a, b) => b.gap - a.gap).slice(0, k - 1).map(g => g.i));
  const groups = []; let cur = [];
  comps.forEach((c, i) => { if (cuts.has(i) && cur.length) { groups.push(cur); cur = []; } cur.push(c); });
  if (cur.length) groups.push(cur);
  if (groups.length !== k) return null;
  return groups.map(g => ({
    x0: Math.min(...g.map(c => c.minX)), x1: Math.max(...g.map(c => c.maxX)),
    y0: Math.min(...g.map(c => c.minY)), y1: Math.max(...g.map(c => c.maxY)),
  }));
}

/* turn a raw model strip into a clean uniform-cell strip PNG.
   Slicing is connected-component based: find blobs, split them into frames at the
   largest horizontal gaps, take each frame's UNION bbox — so a frame's extended axe
   stays whole instead of being clipped into the neighbour cell. Robust to a single
   row OR a 2-row grid (vertical bands first). Frames are packed feet-at-bottom so the
   game's ground anchor = the cell bottom (no floating). */
async function processStrip(rawBuf, spec, opts = {}) {
  const cut = await cutoutRGBA(rawBuf, opts.tol ?? 42, opts.feather ?? 44);
  const { W, H, ch, data } = cut;
  const rawRGBA = Buffer.from(data); // keep our mutated copy (sharp consumed the input)
  const rowMask = rowsWithContent(cut);
  const [ry0, ry1] = firstLast(rowMask);
  if (ry0 < 0) throw new Error('empty after cutout (raise --tol?)');

  // vertical bands → rows. Only accept a row count that divides the frame count.
  let rowRuns = detectRuns(rowMask, H, 0.02, 0.14);
  let rows = rowRuns.length;
  if (rows < 1 || spec.frames % rows !== 0) { rows = 1; rowRuns = [[ry0, ry1]]; }
  const colsPer = spec.frames / rows;
  let mode = rows > 1 ? `grid${rows}x${colsPer}` : 'row';

  const boxes = [];
  for (const [by0, by1] of rowRuns) {
    let grp = groupByGaps(componentsInBand(rawRGBA, W, ch, by0, by1), colsPer);
    if (grp) mode += '·cc';
    else { // blobs merged → even-split this band's content x-range, tight-bbox each cell
      const [cx0, cx1] = firstLast(colsInBand(rawRGBA, W, ch, by0, by1));
      const cw = (cx1 - cx0 + 1) / colsPer;
      grp = Array.from({ length: colsPer }, (_, i) => {
        const sx0 = Math.round(cx0 + i * cw), sx1 = Math.round(cx0 + (i + 1) * cw) - 1;
        let fy0 = by1, fy1 = by0, fx0 = sx1, fx1 = sx0;
        for (let y = by0; y <= by1; y++) for (let x = sx0; x <= sx1; x++) if (rawRGBA[(y * W + x) * ch + 3] > 24) { if (y < fy0) fy0 = y; if (y > fy1) fy1 = y; if (x < fx0) fx0 = x; if (x > fx1) fx1 = x; }
        return { x0: fx0, y0: fy0, x1: fx1, y1: fy1 };
      });
      mode += '·even';
    }
    boxes.push(...grp);
  }
  if (boxes.length !== spec.frames) throw new Error(`sliced ${boxes.length} frames, expected ${spec.frames}`);

  // uniform cells: side + top padding, feet at the BOTTOM edge (draw anchor = ground)
  const padSide = 0.12, padTop = 0.08;
  const cellH = Math.round(Math.max(...boxes.map(b => b.y1 - b.y0 + 1)) * (1 + padTop));
  const cellW = Math.round(Math.max(...boxes.map(b => b.x1 - b.x0 + 1)) * (1 + padSide * 2));
  const outW = cellW * spec.frames;
  const composites = [];
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i], fw = b.x1 - b.x0 + 1, fh = b.y1 - b.y0 + 1;
    const crop = await sharp(rawRGBA, { raw: { width: W, height: H, channels: ch } })
      .extract({ left: b.x0, top: b.y0, width: fw, height: fh }).png().toBuffer();
    composites.push({ input: crop, left: Math.max(0, i * cellW + Math.round((cellW - fw) / 2)), top: Math.max(0, cellH - fh) });
  }
  const out = await sharp({ create: { width: outW, height: cellH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(composites).png({ compressionLevel: 9 }).toBuffer();
  return { buffer: out, frameW: cellW, frameH: cellH, mode };
}

/* ============================================================
   CLI
   ============================================================ */
function parseArgs(argv) {
  const o = { list: false, force: false, only: null, ids: null, limit: Infinity,
    model: process.env.GEMINI_MODEL || 'gemini-3.1-flash-image-preview', size: process.env.GEMINI_IMAGE_SIZE || '2K',
    tol: 42, feather: 44 };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i], next = () => argv[++i];
    if (a === '--list' || a === '-l') o.list = true;
    else if (a === '--reslice') o.reslice = true; // re-cut the saved .work/ raws (no API calls) after a slicer tweak
    else if (a === '--force' || a === '-f') o.force = true;
    else if (a === '--only') o.only = next().split(',').map(s => s.trim()).filter(Boolean);
    else if (a === '--id') o.ids = next().split(',').map(s => s.trim()).filter(Boolean);
    else if (a === '--limit') o.limit = parseInt(next(), 10);
    else if (a === '--model' || a === '-m') o.model = next();
    else if (a === '--size' || a === '-s') o.size = next();
    else if (a === '--tol') o.tol = parseInt(next(), 10);
    else if (a === '--feather') o.feather = parseInt(next(), 10);
  }
  return o;
}

function readIndex() { try { return JSON.parse(fs.readFileSync(path.join(ASSETS, 'manifest.json'), 'utf8')); } catch { return { assets: {} }; } }
function writeIndex(idx) { fs.writeFileSync(path.join(ASSETS, 'manifest.json'), JSON.stringify(idx, null, 2) + '\n'); }

async function main() {
  loadEnv();
  const o = parseArgs(process.argv);
  let specs = buildSpecs();
  if (o.only) specs = specs.filter(s => o.only.includes(s.subject));
  if (o.ids) { const set = new Set(o.ids); specs = specs.filter(s => set.has(s.id)); }

  if (o.list) {
    console.log(`Animation strips — ${specs.length} (model ${o.model} @ ${o.size})\n`);
    for (const s of specs) console.log(`  ${s.id.padEnd(34)} ${s.frames}f @${s.fps}fps  ref:${s.ref}  -> ${s.file}`);
    console.log(`\nest. ≈ $${(specs.length * 0.134).toFixed(2)} (1 image/strip @ ~$0.134).`);
    return;
  }

  fs.mkdirSync(ANIM_DIR, { recursive: true });
  fs.mkdirSync(WORK_DIR, { recursive: true });

  // re-slice saved raws (no API) — handy after a slicer change
  if (o.reslice) {
    const index = readIndex(); index.assets ||= {};
    let ok = 0, miss = 0;
    for (const spec of specs) {
      const raw = path.join(WORK_DIR, spec.id + '.png');
      if (!fs.existsSync(raw)) { console.warn(`– ${spec.id}: no saved raw (.work)`); miss++; continue; }
      try {
        const { buffer, frameW, frameH, mode } = await processStrip(fs.readFileSync(raw), spec, { tol: o.tol, feather: o.feather });
        fs.writeFileSync(path.join(ASSETS, spec.file), buffer);
        index.assets[spec.id] = { file: spec.file, category: 'anim', frames: spec.frames, fps: spec.fps, loop: spec.loop, dh: spec.dh, frameW, frameH, model: o.model, generatedAt: new Date().toISOString() };
        const ratio = (frameH / frameW).toFixed(2);
        console.log(`✓ ${spec.id.padEnd(34)} ${frameW}x${frameH}/frame  ratio ${ratio}  ${mode}`);
        ok++;
      } catch (e) { console.error(`✗ ${spec.id}: ${e.message}`); }
    }
    writeIndex(index);
    console.log(`\nResliced ${ok} from .work/ (${miss} missing). No API calls.`);
    return;
  }

  let todo = specs.filter(s => o.force || !fs.existsSync(path.join(ASSETS, s.file)));
  if (todo.length > o.limit) todo = todo.slice(0, o.limit);
  console.log(`Selected ${specs.length} · to generate ${todo.length} · skip ${specs.length - todo.length}`);
  if (!todo.length) { console.log('Nothing to do (use --force).'); return; }

  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) { console.error('✗ No API key (set GEMINI_API_KEY or in .env).'); process.exit(1); }

  const index = readIndex(); index.assets ||= {};
  const failures = [];
  for (let i = 0; i < todo.length; i++) {
    const spec = todo[i], tag = `[${i + 1}/${todo.length}] ${spec.id}`;
    try {
      const refPath = path.join(ASSETS, spec.ref);
      if (!fs.existsSync(refPath)) throw new Error(`missing reference ${spec.ref} (generate the base sprite first)`);
      const refData = fs.readFileSync(refPath).toString('base64');
      process.stdout.write(`… ${tag}  generating ${spec.frames}f …\n`);
      const { buffer } = await generateWithRetry(
        { apiKey, model: o.model, prompt: spec.prompt, aspect: '16:9', imageSize: o.size,
          referenceImages: [{ mime: 'image/png', data: refData }] },
        { retries: 4, onRetry: (e, n, w) => console.warn(`   ↻ retry ${n} in ${Math.round(w / 1000)}s (${e.status || e.message.slice(0, 40)})`) }
      );
      fs.writeFileSync(path.join(WORK_DIR, spec.id + '.png'), buffer); // raw, for inspection
      const { buffer: out, frameW, frameH, mode } = await processStrip(buffer, spec, { tol: o.tol, feather: o.feather });
      fs.writeFileSync(path.join(ASSETS, spec.file), out);
      index.assets[spec.id] = { file: spec.file, category: 'anim', frames: spec.frames, fps: spec.fps, loop: spec.loop,
        dh: spec.dh, frameW, frameH, model: o.model, generatedAt: new Date().toISOString() };
      console.log(`✓ ${tag}  ${(out.length / 1024).toFixed(0)}KB  ${frameW}x${frameH}/frame  slice:${mode}  -> ${spec.file}`);
    } catch (e) {
      failures.push({ id: spec.id, error: e.message });
      console.error(`✗ ${tag}  ${e.message}`);
    }
    writeIndex(index); // persist after each (resumable)
  }
  console.log(`\nDone — ${todo.length - failures.length} ok, ${failures.length} failed.`);
  if (failures.length) {
    for (const f of failures) console.log(`  ${f.id}: ${f.error}`);
    console.log(`\n  node spritesheet.js --id ${failures.map(f => f.id).join(',')} --force`);
    process.exitCode = 1;
  }
}

if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
module.exports = { buildSpecs, processStrip, cutoutRGBA };
