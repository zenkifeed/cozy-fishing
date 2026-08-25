// sw.js — Service worker cho bản WEB (PWA: cài đặt + chơi offline sau lần tải đầu).
// iOS qua Capacitor (WKWebView) KHÔNG chạy SW → vô hại, native lo cache riêng.
//
// Chiến lược:
//   • navigation  → network-first, rớt mạng thì trả shell đã cache (vẫn vào được game offline).
//   • same-origin → stale-while-revalidate (mở nhanh từ cache, ngầm cập nhật bản mới).
//   • cross-origin (font Google/CDN) → cache-first (opaque OK).
// Đổi VERSION mỗi lần deploy để xoá cache cũ (activate dọn key lệch version).

const VERSION = 'slapstick-v1';
const SHELL = ['/', '/css/style.css', '/js/main.js', '/lib/three.module.js', '/manifest.webmanifest', '/icon.png'];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  // addAll all-or-nothing → bọc catch để 1 asset lỗi không chặn cài SW.
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL).catch(() => {})));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== VERSION && k !== VERSION + '-ext').map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match('/')));
    return;
  }

  if (url.origin === self.location.origin) {
    e.respondWith(caches.open(VERSION).then(async (cache) => {
      const cached = await cache.match(req);
      const network = fetch(req)
        .then((res) => { if (res && res.ok) cache.put(req, res.clone()); return res; })
        .catch(() => cached);
      return cached || network;
    }));
    return;
  }

  // cross-origin: font/CDN — cache-first, chấp nhận opaque response.
  e.respondWith(caches.open(VERSION + '-ext').then(async (cache) => {
    const cached = await cache.match(req);
    if (cached) return cached;
    try { const res = await fetch(req); cache.put(req, res.clone()); return res; }
    catch { return cached || Response.error(); }
  }));
});
