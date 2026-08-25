#!/usr/bin/env node
'use strict';
/* ============================================================
   SLAPSTICK — Meshy 3D model generator

   Turns each hero's generated 2D art (game/assets/heroes/<id>.png) into a
   textured 3D model via the Meshy Image-to-3D API, downloading the .glb (and
   PBR texture maps) into game/assets/models/<id>/.

   Quick start:
     cp .env.example .env        # then put your MESHY_API_KEY in it
     node generate3d.js --list                 # plan + est. credits (no key/cost)
     node generate3d.js --limit 2              # validate look+cost on 2 heroes first
     node generate3d.js                        # everything still missing
     node generate3d.js --id hero_chad --force # redo one

   RULE — skips heroes whose model already exists; a re-run only fills gaps.
   ============================================================ */

const fs = require('node:fs');
const path = require('node:path');
const M = require('./meshy');

const ROOT = path.resolve(__dirname, '..', '..');
const ASSETS = path.join(ROOT, 'game', 'assets');
const MODELS_DIR = path.join(ASSETS, 'models');
const DATA = require(path.join(ROOT, 'game', 'js', 'data.js'));

/* ---------- .env loader (zero-dep; never overrides real env) ---------- */
function loadEnv() {
  try {
    const text = fs.readFileSync(path.join(__dirname, '.env'), 'utf8');
    for (const raw of text.split('\n')) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('='); if (eq < 0) continue;
      const k = line.slice(0, eq).trim(); let v = line.slice(eq + 1).trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
      if (k && !(k in process.env)) process.env[k] = v;
    }
  } catch { /* no .env */ }
}

/* ---------- args ---------- */
function parseArgs(argv) {
  const o = { list: false, force: false, ids: null, limit: Infinity, concurrency: 2,
    aiModel: process.env.MESHY_AI_MODEL || 'meshy-6', polycount: 30000, modelType: null,
    pbr: true, hdTexture: true, formats: ['glb'], poseMode: '', texturePrompt: true,
    rig: true, anims: [89], height: 1.7 };   // rig+anim by default; 89 = Combat_Stance (idle boxer)
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i], next = () => argv[++i];
    switch (a) {
      case '--list': case '-l': o.list = true; break;
      case '--force': case '-f': o.force = true; break;
      case '--id': o.ids = next().split(',').map(s => s.trim()).filter(Boolean); break;
      case '--limit': o.limit = parseInt(next(), 10); break;
      case '--concurrency': case '-c': o.concurrency = Math.max(1, parseInt(next(), 10) || 1); break;
      case '--model': case '-m': o.aiModel = next(); break;
      case '--polycount': o.polycount = parseInt(next(), 10); break;
      case '--lowpoly': o.modelType = 'lowpoly'; break;
      case '--no-pbr': o.pbr = false; break;
      case '--no-hd-texture': o.hdTexture = false; break;   // tắt 2K texture (rẻ hơn ~ credits)
      case '--no-texture-prompt': o.texturePrompt = false; break;
      case '--formats': o.formats = next().split(',').map(s => s.trim()).filter(Boolean); break;
      case '--pose': o.poseMode = next(); break;            // a-pose | t-pose
      case '--rig': o.rig = true; break;
      case '--no-rig': o.rig = false; break;
      case '--anim': o.anims = next().split(',').map(s => parseInt(s.trim(), 10)).filter(n => !isNaN(n)); break;
      case '--height': o.height = parseFloat(next()); break;
      case '--help': case '-h': o.help = true; break;
      default: console.error(`Unknown arg: ${a}`); o.help = true;
    }
  }
  return o;
}

const HELP = `SLAPSTICK Meshy 3D generator

Usage: node generate3d.js [options]
  -l, --list              Print the plan + est. credits, then exit. No API call.
  -f, --force             Regenerate even if the model already exists.
      --id <ids>          Comma-separated hero ids (e.g. hero_chad,hero_robot).
      --limit <n>         Generate at most n this run (validate a few first).
  -c, --concurrency <n>   Parallel Meshy tasks (default 2; free tiers are low).
  -m, --model <name>      Meshy model: meshy-5 | meshy-6 | latest (default meshy-6).
      --polycount <n>     Target polycount 100–300000 (default 30000).
      --lowpoly           model_type=lowpoly (game-ready, lighter).
      --no-pbr            Skip PBR maps (base color only).
      --no-hd-texture     Skip 2K HD texture (default ON — sharper, on-style materials).
      --no-texture-prompt Don't send the per-hero texture hint (saves ~10 credits/model).
      --formats <list>    glb,fbx,obj,usdz,... (default glb).
      --pose <a-pose|t-pose>  Request a rig-friendly pose.
  -h, --help

Config (.env in this folder — copy .env.example):
  MESHY_API_KEY   required to generate — https://www.meshy.ai (Settings → API)
  MESHY_AI_MODEL  default model
`;

/* ---------- source images from the 2D asset manifest ---------- */
function heroImageFile(heroId) {
  // prefer the generated full-body art recorded in the asset index; fall back to png/jpg on disk
  try {
    const idx = JSON.parse(fs.readFileSync(path.join(ASSETS, 'manifest.json'), 'utf8'));
    const e = idx.assets && idx.assets['hero.' + heroId];
    if (e && e.file && fs.existsSync(path.join(ASSETS, e.file))) return path.join(ASSETS, e.file);
  } catch { /* no manifest */ }
  for (const ext of ['png', 'jpg', 'jpeg']) {
    const p = path.join(ASSETS, 'heroes', `${heroId}.${ext}`);
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function buildSpecs() {
  return (DATA.HEROES || []).map(h => ({
    id: h.id, name: h.name,
    img: heroImageFile(h.id),
    // texture hint = ART DIRECTION (GDD + tham chiếu Brawl Stars): cel-shaded MATTE, KHÔNG bóng nhựa,
    // màu bão hoà mạnh, AO mềm bệt sẵn vào texture, viền sạch. Khớp look toon đang render trong game.
    texturePrompt: `Brawl Stars / Clash Royale style stylized ${h.archetype || 'brawler'} "${h.name}", hand-painted cel-shaded matte textures, bold saturated flat colors, soft baked ambient occlusion, clean cartoon shapes, NON-glossy NON-metallic, no photorealism, no specular highlights`,
    outDir: path.join(MODELS_DIR, h.id),
    outGlb: path.join(MODELS_DIR, h.id, 'model.glb'),
  }));
}

const exists = (p) => fs.existsSync(p);

/* ---------- model index (what the game loads) ---------- */
function readIndex() {
  try { return JSON.parse(fs.readFileSync(path.join(MODELS_DIR, 'index.json'), 'utf8')); } catch { return { models: {} }; }
}
function writeIndex(idx) {
  fs.mkdirSync(MODELS_DIR, { recursive: true });
  fs.writeFileSync(path.join(MODELS_DIR, 'index.json'), JSON.stringify(idx, null, 2) + '\n');
}

async function main() {
  loadEnv();
  const o = parseArgs(process.argv);
  if (o.help) { process.stdout.write(HELP); return; }

  let specs = buildSpecs();
  if (o.ids) { const set = new Set(o.ids); specs = specs.filter(s => set.has(s.id)); }

  const missingImg = specs.filter(s => !s.img);
  if (missingImg.length) console.warn(`⚠ ${missingImg.length} hero(es) have no 2D source image (run the Gemini pack first): ${missingImg.map(s => s.id).join(', ')}`);
  specs = specs.filter(s => s.img);

  if (o.list) {
    const perModel = 30 + (o.texturePrompt ? 10 : 0);
    console.log(`Meshy 3D plan — ${specs.length} hero model(s), model "${o.aiModel}", ${o.modelType || 'standard'}, polycount ${o.polycount}${o.pbr ? ', PBR' : ''}\n`);
    for (const s of specs) console.log(`  ${s.id.padEnd(14)} <- ${path.relative(ASSETS, s.img)}  ->  models/${s.id}/model.glb`);
    console.log(`\n~${perModel} credits/model  ·  est. ≈ ${specs.length * perModel} credits total (rough).`);
    console.log(`Output: ${MODELS_DIR}`);
    return;
  }

  if (o.rig && !o.poseMode) o.poseMode = 'a-pose';   // rigging cần pose chuẩn (mặt +Z, A-pose)
  fs.mkdirSync(MODELS_DIR, { recursive: true });
  const idxPre = readIndex();
  const hasModel = (id) => !!(idxPre.models && idxPre.models[id] && idxPre.models[id].glb && fs.existsSync(path.join(ASSETS, idxPre.models[id].glb)));
  let todo = specs.filter(s => o.force || !hasModel(s.id));
  const skipped = specs.length - todo.length;
  if (todo.length > o.limit) todo = todo.slice(0, o.limit);

  console.log(`Meshy "${o.aiModel}"  ·  selected ${specs.length}  ·  skip existing ${skipped}  ·  to generate ${todo.length}  ·  concurrency ${o.concurrency}`);
  if (!todo.length) { console.log('Nothing to do. (Use --force to regenerate.)'); return; }

  const apiKey = process.env.MESHY_API_KEY;
  if (!apiKey) {
    console.error('\n✗ No API key. Set MESHY_API_KEY in tools/meshy-gen/.env (copy .env.example).');
    console.error('  Get one at https://www.meshy.ai → Settings → API Keys.');
    process.exit(1);
  }

  const idx = idxPre; idx.models ||= {};
  idx.generator = { provider: 'meshy', aiModel: o.aiModel, rig: o.rig, anims: o.anims, modelType: o.modelType || 'standard', polycount: o.polycount, pbr: o.pbr, updatedAt: new Date().toISOString() };

  let done = 0, failed = 0; const failures = [];
  let cursor = 0;
  async function worker() {
    while (cursor < todo.length) {
      const s = todo[cursor++];
      const tag = s.id;
      try {
        fs.mkdirSync(s.outDir, { recursive: true });
        const imageUri = M.imageToDataUri(s.img);
        console.log(`▶ ${tag}: image-to-3d (${o.aiModel})…`);
        const taskId = await M.createImageTo3D({ apiKey, imageUri, opts: {
          aiModel: o.aiModel, polycount: o.polycount, modelType: o.modelType, pbr: o.pbr, hdTexture: o.hdTexture,
          formats: ['glb'], poseMode: o.poseMode, texturePrompt: o.texturePrompt ? s.texturePrompt : null,
        } });
        const task = await M.pollUntilDone({ apiKey, id: taskId, kind: 'image', timeoutMs: 900000, intervalMs: 6000,
          onProgress: (p, st) => { if (p % 40 === 0) console.log(`   … ${tag} mesh ${st} ${p}%`); } });
        // base (un-rigged) model + thumbnail
        const baseUrls = task.model_urls || {};
        let baseRel = null;
        if (baseUrls.glb) { const d = path.join(s.outDir, 'base.glb'); await M.downloadTo(baseUrls.glb, d); baseRel = path.relative(ASSETS, d); }
        if (task.thumbnail_url) { try { await M.downloadTo(task.thumbnail_url, path.join(s.outDir, 'thumb.png')); } catch {} }
        let credits = task.consumed_credits || 0;

        let rec;
        if (o.rig) {
          try {
            console.log(`   ⚙ ${tag}: rigging…`);
            const rigId = await M.createRigging({ apiKey, inputTaskId: taskId, heightMeters: o.height });
            const rigTask = await M.pollUntilDone({ apiKey, id: rigId, kind: 'rigging', timeoutMs: 900000, intervalMs: 6000,
              onProgress: (p, st) => { if (p % 50 === 0) console.log(`   … ${tag} rig ${st} ${p}%`); } });
            credits += rigTask.consumed_credits || 0;
            let riggedRel = null;
            const rigUrl = M.riggedGlbUrl(rigTask);
            if (rigUrl) { const d = path.join(s.outDir, 'rigged.glb'); await M.downloadTo(rigUrl, d); riggedRel = path.relative(ASSETS, d); }
            const animations = {};
            let primary = riggedRel;
            for (const action of o.anims) {
              console.log(`   ▶ ${tag}: animation ${action}…`);
              const aId = await M.createAnimation({ apiKey, rigTaskId: rigId, actionId: action });
              const aTask = await M.pollUntilDone({ apiKey, id: aId, kind: 'animation', timeoutMs: 900000, intervalMs: 6000,
                onProgress: (p, st) => { if (p % 50 === 0) console.log(`   … ${tag} anim ${action} ${st} ${p}%`); } });
              credits += aTask.consumed_credits || 0;
              const aUrl = M.animationGlbUrl(aTask);
              if (aUrl) { const d = path.join(s.outDir, `anim_${action}.glb`); await M.downloadTo(aUrl, d); animations[action] = path.relative(ASSETS, d); if (primary === riggedRel || !primary) primary = animations[action]; }
            }
            rec = { glb: primary, riggedGlb: riggedRel, animations, rigTaskId: rigId, base: baseRel, rigged: true, credits, source: path.relative(ASSETS, s.img), generatedAt: new Date().toISOString() };
          } catch (rerr) {
            console.warn(`   ⚠ ${tag}: rig/anim failed (${rerr.message.slice(0, 90)}) → keeping static base model`);
            rec = { glb: baseRel, rigged: false, rigError: rerr.message.slice(0, 140), credits, source: path.relative(ASSETS, s.img), generatedAt: new Date().toISOString() };
          }
        } else {
          rec = { glb: baseRel, rigged: false, credits, source: path.relative(ASSETS, s.img), generatedAt: new Date().toISOString() };
        }
        idx.models[s.id] = rec;
        writeIndex(idx);
        done++;
        console.log(`✓ ${tag}  ${rec.rigged ? 'rigged+anim' : 'static'}  ${credits} credits  -> ${rec.glb || '?'}`);
      } catch (e) {
        failed++; failures.push({ id: s.id, error: e.message });
        console.error(`✗ ${tag}  ${e.message}`);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(o.concurrency, todo.length) }, worker));

  writeIndex(idx);
  console.log(`\nDone — ${done} generated, ${failed} failed, ${skipped} skipped.`);
  console.log(`Index: ${path.join(MODELS_DIR, 'index.json')}`);
  if (failures.length) {
    console.log('\nFailures (re-run to retry just these):');
    for (const f of failures) console.log(`  ${f.id}: ${f.error}`);
    console.log(`\n  node generate3d.js --id ${failures.map(f => f.id).join(',')}`);
    process.exitCode = 1;
  }
}

main().catch(e => { console.error(e); process.exit(1); });
