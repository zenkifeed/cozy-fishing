// build_web.mjs — Bundle + minify bản WEB bằng esbuild (tối ưu #5).
//
// Vì sao: hiện web serve ~692KB JS thô + three.module.js 1.3MB (không tree-shake). Tool này gộp
// toàn bộ đồ thị import từ game/js/main.js (kể cả Three.js → CHỈ giữ phần dùng) thành 1 file
// minified game/dist/app.min.js, và sinh game/dist/index.html trỏ vào đó.
//
// QUAN TRỌNG: KHÔNG đụng game/index.html (vẫn raw ES modules) → Capacitor/iOS ship y nguyên,
// không rủi ro. Bản dist chỉ dành cho web (Vercel buildCommand). dist/ là artifact → gitignore.
//
// Chạy: npm run build

import * as esbuild from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, statSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const GAME = join(root, 'game');
const DIST = join(GAME, 'dist');
mkdirSync(DIST, { recursive: true });

const kb = (n) => (n / 1024).toFixed(0) + 'KB';
const dirSize = (d) => readdirSync(d, { withFileTypes: true }).reduce((s, e) => {
  const p = join(d, e.name);
  return s + (e.isDirectory() ? dirSize(p) : statSync(p).size);
}, 0);

// kích thước JS thô trước (game/js + lib) để báo mức giảm
const rawJs = dirSize(join(GAME, 'js')) + statSync(join(GAME, 'lib', 'three.module.js')).size;

const result = await esbuild.build({
  entryPoints: [join(GAME, 'js', 'main.js')],
  bundle: true,
  minify: true,
  format: 'esm',
  target: ['es2020'],
  legalComments: 'none',
  outfile: join(DIST, 'app.min.js'),
  metafile: true,
  logLevel: 'warning',
});

// sinh dist/index.html: trỏ script vào bundle (paths khác giữ nguyên — đã root-absolute/ăn rewrite).
const html = readFileSync(join(GAME, 'index.html'), 'utf8')
  .replace('<script type="module" src="js/main.js"></script>', '<script type="module" src="/app.min.js"></script>');
writeFileSync(join(DIST, 'index.html'), html);

const outBytes = statSync(join(DIST, 'app.min.js')).size;
console.log('✓ build web (esbuild)');
console.log(`  JS thô (game/js + three):  ${kb(rawJs)}`);
console.log(`  Bundle minified:           ${kb(outBytes)}  (giảm ~${(100 - (outBytes / rawJs) * 100).toFixed(0)}%)`);
console.log(`  → game/dist/app.min.js + game/dist/index.html`);
