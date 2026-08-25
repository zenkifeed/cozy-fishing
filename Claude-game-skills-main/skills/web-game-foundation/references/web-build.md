# Layer 2 — Web ship: bundle, offline, installable

Turn the no-build prototype into a fast, installable, offline-capable web app — without changing
the dev workflow.

## Bundled files (copy into the project)

- `scripts/web/build_web.mjs` → `tools/build_web.mjs` — esbuild bundle + minify (Slapstick saw
  ~−53% JS). Produces a `dist/` you serve in production. Per-game: the entry list / output path.
- `scripts/web/sw.js` → `game/sw.js` — service worker: cache-first for the app shell so it loads &
  plays offline. Per-game: the precache file list + a cache version string to bump on release.
- `templates/manifest.webmanifest` → `game/manifest.webmanifest` — PWA manifest (name, icons,
  `display: standalone`, theme color). Per-game: name/short_name/icons/colors.
- `scripts/web/devserver.py` → `tools/devserver.py` — dev server that sends
  `Cache-Control: no-store`.

## Dev loop

```bash
python3 tools/devserver.py 8137     # serve game/ with no-store; edits show on reload, no hard-refresh
```

**Why not `python3 -m http.server`:** it doesn't set `Cache-Control`, and browsers cache ES modules
so aggressively that reload/fetch-reload/restart all keep stale modules. `devserver.py` fixes this
permanently. (When a module is already stuck in the page session, force it with
`import('./js/x.js?v='+Date.now())` or a hard refresh.)

## Production build & PWA

```bash
node tools/build_web.mjs            # → dist/ (minified bundle)
```

Wire `index.html` to register the service worker (`navigator.serviceWorker.register('sw.js')`) and
link the manifest (`<link rel="manifest" href="manifest.webmanifest">`). Then the game is
installable ("Add to Home Screen") and runs offline.

## Shrink the build (asset pack dominates size)

JS/CSS minify is the small win; the **art pack is the real weight**. Slapstick's pass took the build
**67M → 16M → 8.3M**. The moves, in order of payoff:

- **Convert the art pack to WebP with category-keyed quality.** Resize each image to its *display*
  size first, then encode WebP per category (e.g. heroes/banners q85, small icons q82). PNG→PNG resize
  got 67M→16M; PNG→WebP got a further ~−41% (16M→8.3M) at no visible quality loss. Keep it
  manifest-driven so the loader path updates automatically.
- **Minify CSS as its own esbuild step** → `dist/style.min.css` (don't bundle CSS into the JS). A
  separate file means a CSS-only change doesn't bust the JS cache. (Slapstick: 168KB→146KB.)
- **Precache the MINIFIED shell, not raw sources.** The SW `SHELL` list must point at
  `/app.min.js` + `/style.min.css` (the real shipped files), **not** `/js/main.js` +
  `/lib/three.module.js` — precaching raw sources double-loads ~1.3MB and can serve stale unminified
  code. Bump the SW cache version when the shell list changes.
- **`.vercelignore` (or your CDN's ignore) to exclude non-web files.** Keep only `game/` (+ build
  `tools/`) on the CDN; exclude `ios/`, `docs/`, `*.py`, `*.csv`, raw `resources/`. Slapstick trimmed
  ~13M off every deploy.
- **Cache headers: immutable for `/assets/**`, revalidate for HTML/CSS; cache-bust by `?v=`.** Append
  `?v=<manifest.updatedAt>` to asset URLs so a regenerated pack overrides the browser cache while
  static assets still get `Cache-Control: immutable`.
- **Prune dead manifest entries before deploy.** A manifest pointing at files that no longer exist
  makes the loader fire 404s on boot and drags the splash gate; auto-remove orphans in the optimize
  step.

## Runtime perf gotcha

- **Don't `array.filter()` particle/tween/burst lists every frame** — it allocates a new array each
  frame and spikes GC during heavy scenes. Remove dead entries in place with a **reverse loop +
  `splice(i,1)`**. (Cheap change, measurable GC relief in combat with many particles.)

## Gotchas

- **Bump the SW cache version every release**, or clients keep the old shell forever.
- **`file://` + `fetch(JSON)`** hits CORS — always serve over http (the asset loader silently
  no-ops on `file://`, staying procedural).
- Keep the SW **cache-first for the shell but network-first (or skip) for the asset manifest** so
  newly generated art isn't masked by a stale cache.
