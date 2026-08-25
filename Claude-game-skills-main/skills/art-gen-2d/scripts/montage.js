'use strict';
/* Quick contact-sheet builder so we can eyeball the whole pack at once.
   Usage: node montage.js <category-dir> <out.png> [cell]                */
const sharp = require('sharp');
const fs = require('node:fs');
const path = require('node:path');

async function main() {
  const dir = process.argv[2];
  const out = process.argv[3];
  const cell = parseInt(process.argv[4] || '180', 10);
  const pad = 8, label = 16;
  const files = fs.readdirSync(dir).filter(f => /\.(png|jpe?g)$/i.test(f)).sort();
  const cols = Math.min(6, Math.ceil(Math.sqrt(files.length)) + 1);
  const rows = Math.ceil(files.length / cols);
  const cw = cell + pad * 2, ch = cell + pad * 2 + label;
  const W = cols * cw, H = rows * ch;
  const checker = Buffer.from(
    `<svg width="${W}" height="${H}"><rect width="100%" height="100%" fill="#c9c9c9"/></svg>`);
  const base = sharp(checker).png();
  const comps = [];
  for (let i = 0; i < files.length; i++) {
    const c = i % cols, r = (i / cols) | 0;
    const x = c * cw + pad, y = r * ch + pad;
    const buf = await sharp(path.join(dir, files[i]))
      .resize(cell, cell, { fit: 'contain', background: { r: 220, g: 220, b: 220, alpha: 1 } })
      .png().toBuffer();
    comps.push({ input: buf, left: x, top: y });
    const txt = files[i].replace(/\.(png|jpe?g)$/i, '');
    const svg = Buffer.from(`<svg width="${cw}" height="${label}"><text x="${cw/2}" y="12" font-family="monospace" font-size="11" fill="#111" text-anchor="middle">${txt}</text></svg>`);
    comps.push({ input: svg, left: c * cw, top: r * ch + pad * 2 + cell });
  }
  await base.composite(comps).toFile(out);
  console.log('wrote', out, `${files.length} imgs ${cols}x${rows}`);
}
main().catch(e => { console.error(e); process.exit(1); });
