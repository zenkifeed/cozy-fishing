#!/usr/bin/env node
'use strict';
/* ============================================================
   Stickman Chopper — asset generator CLI

   Reads the manifest (derived from game data) and generates each
   image via the Gemini image API, writing PNGs into the assets dir.

   Quick start:
     export GEMINI_API_KEY=...          # from https://aistudio.google.com/apikey
     node generate.js --list            # preview plan + est. cost (no key needed)
     node generate.js                   # generate everything still missing
     node generate.js --only heroes,pets
     node generate.js --id hero.wood_warden --force
   ============================================================ */

const fs = require('node:fs');
const path = require('node:path');
const { manifest, CATEGORIES } = require('./manifest');
const { generateWithRetry, isImagenModel } = require('./gemini');

/* ---------- arg parsing ---------- */
function parseArgs(argv) {
  const o = {
    list: false, force: false, dryRun: false,
    only: null, ids: null, limit: Infinity, concurrency: 3,
    model: process.env.GEMINI_MODEL || 'gemini-3.1-flash-image-preview',
    size: process.env.GEMINI_IMAGE_SIZE || null, // "512"/"1K"/"2K"/"4K"; null = model default
    out: path.resolve(__dirname, '..', '..', 'game', 'assets'),
    pricePerImage: null,
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    switch (a) {
      case '--list': case '-l': o.list = true; break;
      case '--dry-run': o.dryRun = true; break;
      case '--force': case '-f': o.force = true; break;
      case '--only': o.only = next().split(',').map((s) => s.trim()).filter(Boolean); break;
      case '--id': o.ids = next().split(',').map((s) => s.trim()).filter(Boolean); break;
      case '--limit': o.limit = parseInt(next(), 10); break;
      case '--concurrency': case '-c': o.concurrency = Math.max(1, parseInt(next(), 10) || 1); break;
      case '--model': case '-m': o.model = next(); break;
      case '--size': case '-s': o.size = next(); break;
      case '--out': case '-o': o.out = path.resolve(next()); break;
      case '--price': o.pricePerImage = parseFloat(next()); break;
      case '--help': case '-h': o.help = true; break;
      default:
        console.error(`Unknown argument: ${a}`);
        o.help = true;
    }
  }
  return o;
}

const HELP = `Stickman Chopper asset generator

Usage: node generate.js [options]

  -l, --list            Print the plan (ids, files, prompts) + est. cost, then exit. No API call.
      --dry-run         Run selection/skip logic and print what *would* generate, then exit.
  -f, --force           Regenerate even if the output file already exists.
      --only <cats>     Comma-separated categories to include. Available:
                        ${CATEGORIES.join(', ')}
      --id <ids>        Comma-separated asset ids (e.g. hero.wood_warden,pet.nullfox).
      --limit <n>       Generate at most n assets this run.
  -c, --concurrency <n> Parallel requests (default 3).
  -m, --model <name>    Image model (default gemini-3.1-flash-image-preview).
                        Gemini native: gemini-3.1-flash-image-preview (Nano Banana 2, default),
                                       gemini-3-pro-image-preview (Nano Banana Pro), gemini-2.5-flash-image
                        Imagen:        imagen-4.0-generate-001 / imagen-3.0-generate-002
  -s, --size <res>      Image resolution for Gemini 3 image models: 512 | 1K | 2K | 4K
                        (case-sensitive; default = model default ~1K).
  -o, --out <dir>       Output directory (default ../../game/assets).
      --price <usd>     Override per-image price used for cost estimate.
  -h, --help            Show this help.

Config (env or a .env file in this folder — copy .env.example):
  GEMINI_API_KEY (or GOOGLE_API_KEY)   required to generate — https://aistudio.google.com/apikey
  GEMINI_MODEL                         default model
  GEMINI_IMAGE_SIZE                    default resolution (512/1K/2K/4K)
`;

/* rough public list-prices (USD/image) for the estimate only */
const PRICE_HINT = (model, size) => {
  if (/imagen-4.*ultra/i.test(model)) return 0.06;
  if (/imagen/i.test(model)) return 0.04;
  if (/gemini-3.*pro.*image/i.test(model)) return /4k/i.test(size || '') ? 0.24 : 0.134; // Nano Banana Pro
  if (/gemini-3.*flash.*image/i.test(model)) return 0.039; // Nano Banana 2 (flash)
  return 0.039; // gemini-2.5-flash-image (~1290 output tokens)
};

/* Tiny zero-dep .env loader: KEY=VALUE lines, # comments; never overrides
   variables already present in the environment. */
function loadEnv() {
  const p = path.join(__dirname, '.env');
  let text;
  try { text = fs.readFileSync(p, 'utf8'); } catch { return; }
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq < 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1);
    if (key && !(key in process.env)) process.env[key] = val;
  }
}

function selectSpecs(o) {
  let specs = manifest;
  if (o.only) {
    const bad = o.only.filter((c) => !CATEGORIES.includes(c));
    if (bad.length) {
      console.error(`Unknown categor${bad.length > 1 ? 'ies' : 'y'}: ${bad.join(', ')}`);
      console.error(`Available: ${CATEGORIES.join(', ')}`);
      process.exit(1);
    }
    specs = specs.filter((s) => o.only.includes(s.category));
  }
  if (o.ids) {
    const set = new Set(o.ids);
    specs = specs.filter((s) => set.has(s.id));
    const found = new Set(specs.map((s) => s.id));
    const missing = o.ids.filter((id) => !found.has(id));
    if (missing.length) console.error(`Warning: no such id(s): ${missing.join(', ')}`);
  }
  return specs;
}

const outPathFor = (out, spec) => path.join(out, spec.file);
const exists = (p) => fs.existsSync(p);

/* simple concurrency pool */
async function runPool(jobs, concurrency, worker) {
  let idx = 0;
  const runners = Array.from({ length: Math.min(concurrency, jobs.length) }, async () => {
    while (idx < jobs.length) {
      const my = idx++;
      await worker(jobs[my], my);
    }
  });
  await Promise.all(runners);
}

function readIndex(out) {
  const p = path.join(out, 'manifest.json');
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return { assets: {} }; }
}
function writeIndex(out, index) {
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(index, null, 2) + '\n');
}

async function main() {
  loadEnv();
  const o = parseArgs(process.argv);
  if (o.help) { process.stdout.write(HELP); return; }

  const specs = selectSpecs(o);
  const price = o.pricePerImage != null ? o.pricePerImage : PRICE_HINT(o.model, o.size);
  const sizeLabel = o.size ? ` @ ${o.size}` : '';

  if (o.list) {
    console.log(`Asset plan — ${specs.length} asset(s), model "${o.model}"${sizeLabel}\n`);
    const byCat = {};
    for (const s of specs) (byCat[s.category] ||= []).push(s);
    for (const cat of Object.keys(byCat)) {
      console.log(`■ ${cat} (${byCat[cat].length})`);
      for (const s of byCat[cat]) {
        console.log(`   ${s.id.padEnd(22)} ${s.aspect.padEnd(5)} ${(s.blend ? '[' + s.blend + '] ' : '')}${s.file}`);
        console.log(`      ${s.prompt.slice(0, 150)}${s.prompt.length > 150 ? '…' : ''}`);
      }
    }
    console.log(`\nTotal: ${specs.length} images  ·  est. ≈ $${(specs.length * price).toFixed(2)} at $${price}/image (rough).`);
    console.log(`Output dir: ${o.out}`);
    return;
  }

  // figure out what actually needs generating
  fs.mkdirSync(o.out, { recursive: true });
  let todo = specs.filter((s) => o.force || !exists(outPathFor(o.out, s)));
  const skipped = specs.length - todo.length;
  if (todo.length > o.limit) todo = todo.slice(0, o.limit);

  console.log(`Model: ${o.model}${sizeLabel}  ·  selected ${specs.length}  ·  skip existing ${skipped}  ·  to generate ${todo.length}  ·  concurrency ${o.concurrency}`);
  if (todo.length === 0) { console.log('Nothing to do. (Use --force to regenerate.)'); return; }

  if (o.dryRun) {
    console.log('\n[dry-run] would generate:');
    for (const s of todo) console.log(`  ${s.id}  ->  ${s.file}`);
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    console.error('\n✗ No API key. Set GEMINI_API_KEY (or GOOGLE_API_KEY).');
    console.error('  Get one free at https://aistudio.google.com/apikey, then either:');
    console.error('    export GEMINI_API_KEY=your_key_here');
    console.error('  or create tools/asset-gen/.env (copy .env.example) with GEMINI_API_KEY=...');
    process.exit(1);
  }

  const index = readIndex(o.out);
  index.generator = { model: o.model, imageSize: o.size || null, updatedAt: new Date().toISOString() };
  index.assets ||= {};

  let done = 0, failed = 0;
  const failures = [];
  const t0 = Date.now();

  await runPool(todo, o.concurrency, async (spec, i) => {
    const outFile = outPathFor(o.out, spec);
    const tag = `[${String(i + 1).padStart(3)}/${todo.length}] ${spec.id}`;
    try {
      const { buffer, ext } = await generateWithRetry(
        { apiKey, model: o.model, prompt: spec.prompt, aspect: spec.aspect, imageSize: o.size },
        { retries: 4, onRetry: (e, n, wait) => console.warn(`   ↻ ${tag} retry ${n} in ${Math.round(wait / 1000)}s (${e.status || e.message.slice(0, 40)})`) }
      );
      // honour the real returned extension if it isn't png
      let finalFile = outFile;
      if (ext !== 'png' && outFile.endsWith('.png')) finalFile = outFile.slice(0, -4) + '.' + ext;
      fs.mkdirSync(path.dirname(finalFile), { recursive: true });
      fs.writeFileSync(finalFile, buffer);
      const rel = path.relative(o.out, finalFile);
      index.assets[spec.id] = { file: rel, category: spec.category, aspect: spec.aspect, imageSize: o.size || null, blend: spec.blend || null, model: o.model, bytes: buffer.length, prompt: spec.prompt, generatedAt: new Date().toISOString() };
      done++;
      console.log(`✓ ${tag}  ${(buffer.length / 1024).toFixed(0)} KB  -> ${rel}`);
    } catch (e) {
      failed++;
      failures.push({ id: spec.id, error: e.message });
      console.error(`✗ ${tag}  ${e.message}`);
    }
  });

  writeIndex(o.out, index);
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`\nDone in ${secs}s — ${done} generated, ${failed} failed, ${skipped} skipped.`);
  console.log(`Index: ${path.join(o.out, 'manifest.json')}`);
  if (failures.length) {
    console.log('\nFailures (re-run to retry just these):');
    for (const f of failures) console.log(`  ${f.id}: ${f.error}`);
    console.log(`\n  node generate.js --id ${failures.map((f) => f.id).join(',')}`);
    process.exitCode = 1;
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
