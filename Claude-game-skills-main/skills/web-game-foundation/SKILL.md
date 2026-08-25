---
name: web-game-foundation
description: >-
  The reusable tech backbone for shipping a web-first mobile game: scaffold a no-build vanilla-JS
  game (data/engine/ui/main split + derived() stats + fail-safe asset loader + localStorage save),
  bundle it for web (esbuild minify + service worker offline + installable PWA + no-cache dev
  server), wrap it with Capacitor into native Android/iOS, and wire in analytics tracking
  (AppsFlyer + Firebase, one-door taxonomy) and monetization (AppLovin MAX ads + IAP + bundles +
  player segmentation + App Store Connect IAP CSV). USE whenever starting a new web/mobile game
  project, turning a browser prototype into a shippable app, wrapping a web game with Capacitor for
  Android/iOS, adding ads/IAP/in-app-purchases, adding analytics/attribution, or preparing a store
  build. This is the foundation every game project reuses; game features (heroes, upgrades,
  equipment, lootbox, 2D/3D art, etc.) are SEPARATE opt-in skills layered on top. Do NOT use for
  pure game-design docs (that's gdd-builder) or combat/gameplay logic.
---

# Web Game Foundation

The **tech backbone** reused by every game project. It is intentionally **feature-free**: it gives
you a playable, installable, shippable, instrumented, monetizable shell. What the game actually
*is* (heroes, upgrades, equipment, lootbox, art) is layered on as **separate opt-in skills**.

The standard project arc this skill covers:

```
vanilla web prototype  →  bundle + PWA (web ship)  →  Capacitor wrap (Android/iOS)
                       →  tracking (AppsFlyer + Firebase)  →  monetization (ads + IAP)  →  store
```

## Interview first (AskUserQuestion)

When invoked directly (not via `game-builder`, which already asks), ask with `AskUserQuestion`:
- **Target** (single) — `Web only` · `Web + Capacitor (Android/iOS store)`
- **Layers now** (multiSelect) — `Scaffold` · `Web ship (PWA)` · `Native (Capacitor)` · `Tracking` ·
  `Monetization`
- **Monetization** (multiSelect, if chosen) — `AppLovin ads` · `IAP + bundles` · `Battle pass` · `None`

Use the answers to decide which of the five layers to set up now and which SDK ids to put in
`monetize.js`. Defer the native/monetization layers if it's a pure web prototype.

## The five layers (each has a reference doc + bundled code)

| Layer | What you get | Reference | Bundled |
|---|---|---|---|
| **1. Scaffold** | no-build `data/engine/ui/main` split, `derived()` stat model, lazy fail-safe asset loader, save+offline | `references/scaffold.md` | `scripts/web/assets.js` |
| **2. Web ship** | esbuild minify, service-worker offline, installable PWA, no-cache dev server | `references/web-build.md` | `scripts/web/{build_web.mjs,sw.js,devserver.py}`, `templates/manifest.webmanifest` |
| **3. Native ship** | Capacitor → Android/iOS, AppLovin SPM patch, `deviceready` ordering, native smoke tests | `references/capacitor-ship.md` | `scripts/native/*`, `templates/{capacitor.config.json,IOS_BUILD.md}` |
| **4. Tracking** | one-door event taxonomy fanned out to AppsFlyer + Firebase | `references/tracking.md` | `scripts/tracking/{track.js,appsflyer.js}` |
| **5. Monetization** | AppLovin MAX ads, IAP, bundles, player segmentation, store CSV | `references/monetization.md` | `scripts/monetization/{ads,iap,monetize,pass}.js`, `gen_iap_csv.mjs` |

You can adopt them in order, or pull just the layer you need — they are loosely coupled.

## The ONE config file you edit per game: `monetize.js`

Almost every per-game id lives in **`scripts/monetization/monetize.js`**, which `ads.js`, `iap.js`,
`track.js`, and `appsflyer.js` all import. To re-skin the whole stack for a new game you mainly edit:

- `MAX` — AppLovin `sdkKey` + `adUnits` (rewarded/interstitial unit ids per platform).
- `APPSFLYER` — `devKey` + iOS `appId`.
- `IAP_PRODUCTS` / `IAP_SUBS` — product ids (use your reverse-DNS prefix, e.g.
  `com.yourco.yourgame.gems.tier1`), prices, and the `grant:{}` each gives.
- segmentation tables (free → minnow → dolphin → whale) + limited offers.

Everything else in those files is engine-agnostic plumbing. **Never commit real keys** — keep the
sdkKey/devKey out of git or inject at build time; the bundled values are Slapstick's and must be
replaced.

## How to apply it

1. **Read the reference for the layer you're adding** before copying code — each lists the exact
   per-game edits and the gotchas (the `deviceready` race, double-matting, no-cache module caching).
2. **Copy the bundled files** into the project at the canonical paths (`game/js/*.js`,
   `tools/*.mjs`, `game/sw.js`, repo-root `capacitor.config.json`).
3. **Edit `monetize.js`** with the new game's ids; replace the manifest/app name/icon.
4. **Keep everything fail-safe**: ads/iap/tracking all degrade to a no-op simulation on web and on
   missing SDKs, so the game is always playable. Don't add code paths that can throw and block boot.
5. **Verify**: run the native smoke tests (`scripts/native/*_native_test.mjs`) and load the bundled
   web build before shipping.

## Hard rules (learned on Slapstick)

- **Wait for `deviceready` before initializing native SDKs.** Cordova/Capacitor plugins clobber
  `window.applovin` etc. only *after* `deviceready`; initializing earlier silently no-ops ("I wired
  MAX correctly but no ads show"). `ads.js`/`iap.js` already gate on this — keep it.
- **One door for economy + events.** All rewards are granted through a single `Meta` entry point;
  all analytics go through `track.js`'s one-door API. Don't sprinkle direct SDK calls.
- **Heal IAP entitlements on load — own the product ⇒ force the flag.** A non-consumable (remove-ads,
  premium) lives in two places: the canonical owned-products list and a convenience flag the game
  reads. Partial restores / old saves / idempotent re-delivery desync them ("I bought remove-ads but
  ads still show"). On every load, reconcile: if `iap.owned` contains the product, **force the flag
  true** — a **one-way heal, never revoke**. The ads/feature layer then reads only the flag at boot.
- **Guard purchases against double-fire.** Set a `_buying` flag, disable the button and show a
  "⏳ processing…" state for the duration; restore on success *and* on error. Restore/subscribe
  buttons too. A double-tapped IAP is a support ticket.
- **Android hardware back: handle it, fail-safe.** Wire `@capacitor/app`'s `backButton` to a
  tiered fallback — close the top modal → else go Home → else double-tap-within-2s to exit (toast the
  reminder). Trap all exceptions in the listener; on web/iOS/missing plugin it's a no-op.
- **iOS build number from CI, not by hand.** An Xcode Cloud `ci_scripts/ci_pre_xcodebuild.sh` (must
  be executable) patches `CURRENT_PROJECT_VERSION` (→ CFBundleVersion) from `$CI_BUILD_NUMBER` so it
  always climbs and never collides with an uploaded build; bump `MARKETING_VERSION` manually per
  release. (Stops the "bundle version already used" upload rejection.)
- **Bump the service-worker cache version on EVERY asset change.** Shipping new icons/art/layout
  without bumping the SW cache string (`game-v7`→`v8`, old caches deleted on `activate`) leaves
  players staring at stale assets. Treat the bump as part of the asset change, not an afterthought.
- **Adapt rendering to the device tier.** For a WebGL/canvas game: cap `devicePixelRatio` by tier,
  **skip MSAA on hi-DPI screens** (DPR ≥ ~1.75 already over-samples — MSAA just burns GPU/battery),
  and run an **adaptive resolution scaler** off an EMA of frame time (downscale when slow, upscale
  when fast, with a cooldown to avoid thrashing) — but **pause it during cutscenes/closeups** so a
  framebuffer realloc never stalls the climax.
- **No-cache dev server.** Browser ES-module caching is extremely sticky on plain `http.server`;
  use `scripts/web/devserver.py` (sends `Cache-Control: no-store`) so edits show up without a hard
  refresh.
- **Replace the secrets.** The bundled `monetize.js`/`appsflyer.js` carry Slapstick's ids/keys as
  examples. Swap them, and don't commit production keys.
- **Foundation stays feature-free.** Resist adding game systems here. Heroes, upgrades, equipment,
  lootbox, 2D/3D art, liveops are their own skills so each game opts in to only what it needs.

## What this skill deliberately excludes

Game features and design. Use the matching skill instead: `gdd-builder` (design docs), `art-gen-2d`
/ `char-3d-meshy` / `char-3d-tripo` (art), `hero-roster` / `stat-upgrade` / `equipment-gear` /
`lootbox-gacha` / `matchmaking` (systems), `liveops-retention`, `social-viral`, `online-backend`,
`procedural-audio`, `game-ui-ux`.
