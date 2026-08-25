# Layer 1 — Scaffold: no-build vanilla game

A playable game with **no bundler, no framework, no build step**. Plain `<script>` tags in
dependency order; runs from `file://` or any static server.

> **Project structure = Feature-Sliced Design.** For maintainability, scaffold the project into FSD
> slices (`src/{app,pages,widgets,features,entities,shared}`) — apply the **`fsd-game-architecture`**
> skill for the layout + import rules + the skill→slice map. The file-split below is the *minimal*
> form (and maps onto FSD: `data.js`→`shared/config`, `engine.js`→`entities`+`features`+`app` state,
> `ui.js`→`pages`+`widgets`, `main.js`→`app`, `assets.js`→`shared/assets`). The state-vs-render and
> `derived()` principles here hold inside every slice.

## File split (single responsibility each)

```
game/
  index.html      — layout (e.g. 9:16 phone frame), <canvas> + UI containers, <script> tags in order
  css/style.css   — one theme, all styling
  js/
    data.js       — ALL tunable numbers + content (single source of truth). Engine reads it; the
                    art manifest derives from it → balance and art can't drift.
    engine.js     — state + save/load + derived() + every gameplay system. No DOM.
    ui.js         — render only: canvas scene + every panel/modal. Reads engine, never owns state.
    main.js       — one requestAnimationFrame loop, wiring, offline/background catch-up.
    assets.js     — lazy, fail-safe art loader (bundled here).
  assets/         — generated art + manifest.json
```

## The `derived()` stat model

`engine.js` exposes `derived()` that **recomputes every effective stat from scratch** out of base
+ upgrades + gear + buffs each time it's needed. UI and systems read `derived()`; nothing caches a
mutated stat. This is what lets feature skills (upgrade, equipment, lootbox) plug in: each
contributes to the bundle `derived()` assembles, and `derived()===null` (e.g. for bots/sims) yields
neutral values so balance is invariant.

> Keep a single hard-cap clamp inside `derived()` so no stacked source can exceed the ceiling.

## Save / offline

Persist the whole save object to `localStorage` on meaningful changes; on boot, read it back and
run an **offline catch-up** (elapsed-time → idle gains / cooldown advances). Migrate old saves
defensively (`Object.assign(defaultSave, loaded)` + per-field normalizers) so adding fields never
bricks an existing player.

## The asset loader (`scripts/web/assets.js`)

Copy it to `game/js/assets.js`. Contract: `Assets.get(id)` returns the decoded image once cached,
else `null` → the canvas draws **procedurally** that frame. Consequences:

- The game is 100% playable with **zero art present** (pure procedural fallback).
- Art is an upgrade you add category by category (`art-gen-2d` / `char-3d-*` skills).
- On `file://` (where `fetch` is blocked) it silently no-ops and stays procedural.
- `Assets.onReady`/`whenReady` let UI re-render once a category finishes loading.

## Per-game edits

- Author `data.js` for your game; everything else is structure you keep.
- Name roster entries with stable `key`s — they become asset ids (`hero.<key>`), keeping the art
  manifest in sync (see `art-gen-2d`).

> Designing the systems/economy first? That's the `gdd-builder` skill. Making it playable with real
> art? `art-gen-2d`. This layer is just the runnable shell.
