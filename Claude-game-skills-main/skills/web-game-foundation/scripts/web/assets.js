// assets.js — lazy, fail-safe loader cho art pack (Gemini sinh ra qua tools/asset-gen).
// Quy tắc: game chạy 100% KHÔNG cần art. Assets.get(id) trả <img> đã decode, hoặc null
// → scene/canvas vẽ procedural frame đó. Trên file:// (fetch bị chặn) thì im lặng no-op,
// giữ procedural. KHÔNG bao giờ throw ra ngoài (mọi lỗi → coi như "chưa có art").
//
// Manifest format (do generate.js ghi): { generator:{model,updatedAt,...},
//   assets: { "<id>": { file, category, aspect, blend, ... }, ... } }   ← OBJECT theo id.

const cache = new Map();   // id -> HTMLImageElement (chỉ set khi đã load xong)
const meta = new Map();    // id -> entry {file, category, aspect, blend, ...}
let manifest = null;
let ready = false;         // true khi đã đọc manifest (dù 0 hay nhiều ảnh)
let settled = false;       // true khi init() chạy xong (kể cả thất bại)
const readyCbs = [];
let _resolveWhenReady;
const _whenReady = new Promise((r) => { _resolveWhenReady = r; });

function _finish() {
  settled = true;
  _resolveWhenReady();
  for (const cb of readyCbs.splice(0)) { try { cb(); } catch (_) {} }
}

export const Assets = {
  async init(base = './assets/') {
    try {
      const res = await fetch(base + 'manifest.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error('no manifest');
      manifest = await res.json();
      // cache-bust theo lần gen gần nhất để trình duyệt không phục vụ ảnh cũ
      const ver = manifest.generator && manifest.generator.updatedAt;
      const q = ver ? '?v=' + encodeURIComponent(ver) : '';
      const entries = Object.entries(manifest.assets || {});
      ready = true;
      // nạp song song, KHÔNG chặn game; init() resolve sau khi mọi ảnh đã thử load xong
      // (allSettled → 1 ảnh hỏng không treo phần còn lại) để onReady() áp được art "nền".
      const loads = entries.map(([id, entry]) => new Promise((done) => {
        meta.set(id, entry);
        const img = new Image();
        img.onload = () => { cache.set(id, img); done(); };
        img.onerror = () => done();
        img.src = base + entry.file + q;
      }));
      await Promise.allSettled(loads);
    } catch (_) {
      ready = false;   // không có art pack → procedural hoàn toàn (đường đi mặc định)
    } finally {
      _finish();
    }
  },

  get(id) { return cache.get(id) || null; },
  has(id) { return cache.has(id); },
  meta(id) { return meta.get(id) || null; },
  blendOf(id) { const e = meta.get(id); return (e && e.blend) || null; },

  // Gọi cb khi art "đã thử nạp xong" (cho việc áp texture nền 1 lần — vd backdrop arena).
  // Nếu đã xong rồi thì gọi ngay. Luôn fail-safe.
  onReady(cb) {
    if (typeof cb !== 'function') return;
    if (settled) { try { cb(); } catch (_) {} } else readyCbs.push(cb);
  },
  get whenReady() { return _whenReady; },

  get isReady() { return ready; },
};
