# Layer 4 — Tracking: one-door taxonomy, multi-sink

A single place all analytics flows through, fanned out to every available sink. Add a sink once and
every event reaches it; the game code never touches an SDK directly.

## Bundled files

- `scripts/tracking/track.js` → `game/js/track.js` — the central one-door layer:
  - `logEvent(name, params)` fan-out to all sinks.
  - Named event helpers that enforce the **event taxonomy** (correct names + params per your
    tracking plan) so call sites can't drift.
  - User-property cache merged + pushed to each sink (Firebase `setUserProperty`, AppsFlyer
    `setAdditionalData`) on change.
- `scripts/tracking/appsflyer.js` → `game/js/appsflyer.js` — AppsFlyer attribution sink (native;
  web → no-op).

## Sinks (current)

- **AppsFlyer** — attribution + events, via `appsflyer.js` (active).
- **Firebase Analytics** — auto-detected via `window.Capacitor.Plugins.FirebaseAnalytics` if the
  plugin is present; no-op otherwise. Add the plugin to light it up; no code change needed.

Both degrade to no-op on web and when the SDK is absent — tracking never blocks the game.

## Per-game edits

1. **Event taxonomy** — define your plan (event names + params + which user properties matter), then
   add/rename the helper methods in `track.js` so the taxonomy is enforced in code, not by
   convention. Keep machine tokens (event/param names) in English for portability.
2. **AppsFlyer config** lives in `monetize.js` → `APPSFLYER.devKey` + iOS `appId`. Replace with your
   own; never commit the real devKey.
3. To add a sink (e.g. a custom HTTP endpoint, Adjust, GA4), add one method to the fan-out in
   `track.js`; every existing event reaches it automatically.

## Rules

- **Every event goes through `track.js`.** No direct `logEvent`/SDK calls scattered in UI/engine.
- **Gate native init on `deviceready`** (the AppsFlyer SDK clobbers its global only after it) — the
  bundled code already does; verify with `scripts/native/appsflyer_native_test.mjs` /
  `track_native_test.mjs`.
- **Name events once, reuse the helper** — a typo in an event name is invisible until the dashboard
  is wrong; the helper layer prevents it.
