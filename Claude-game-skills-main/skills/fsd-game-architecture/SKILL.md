---
name: fsd-game-architecture
description: >-
  Structure a web game with Feature-Sliced Design (FSD) for long-term maintainability — the maximally
  decomposed, no-build vanilla-JS layout where each feature is an isolated slice. Defines the FSD
  layers adapted for games (app → pages/screens → widgets → features → entities → shared), the
  strict downward-only import rule, per-slice public APIs (index.js), and a mapping of every reusable
  game skill to its slice. This is the project skeleton the foundation scaffolds and every feature
  skill slots into. USE whenever organizing or refactoring a game project's folder structure, deciding
  where code belongs, splitting a monolithic game into maintainable slices, enforcing module
  boundaries, or setting up a new game's architecture. Pairs with web-game-foundation (scaffolds this)
  and game-builder (assembles slices). Do NOT use for non-game apps' bespoke architecture or for the
  game-design docs (gdd-builder).
---

# FSD Game Architecture

Feature-Sliced Design applied to a no-build vanilla-JS game: the project split into **isolated
slices** so each feature can be added, changed, or removed without touching the others. This is what
makes the feature-skill decomposition real — **each feature skill is a slice**.

## The layers (top imports from below, never up or sideways)

```
src/
  app/        # boot, the rAF loop, wiring, global providers + style tokens. Composes everything.
  pages/      # one folder per top-level SCREEN (home, shop, equipment, battle, result, roster…)
  widgets/    # composite UI blocks reused across pages (nav-bar, chest-row, paper-doll,
              #   reward-reveal, side-rail, hud)
  features/   # user ACTIONS (verbs): one slice per feature skill
              #   (stat-upgrade, equip-gear, open-lootbox, daily-quest, share-clip, matchmaking…)
  entities/   # business NOUNS + their state (hero, item, box, currency, clan, rival, opponent…)
  shared/     # reusable infra, ZERO business logic
              #   lib/ (three, gltf, draco, juice helpers) · ui/ (buttons, modal shell, tokens)
              #   audio/ (sound, music) · assets/ (loader + manifest + fx) · api/ (net client)
              #   config/ (data.js tunables, feature flags)
```

**The import rule (the whole point):** a layer may import only from layers **below** it
(`app → pages → widgets → features → entities → shared`). A feature **never** imports another feature;
two features compose only at the `pages`/`widgets` level above them. This is what keeps the project
maintainable at scale — dependencies flow one way, so a change can't ripple sideways.

## Slice anatomy (segments)

Each slice contains only the segments it needs:

```
features/open-lootbox/
  ui/        # the slice's DOM/canvas rendering
  model/     # its state + logic (the slice of engine state it owns)
  lib/       # local helpers
  api/       # calls to shared/api if it talks to a server
  index.js   # PUBLIC API — the ONLY thing other layers may import from this slice
```

**Public API rule:** other code imports from `features/open-lootbox` (its `index.js`), never reaches
into `features/open-lootbox/ui/whatever.js`. Each slice decides what it exposes. This is the
encapsulation that lets you refactor a slice's insides freely.

## No-build adaptation (no bundler)

- Use native `<script type="module">` + **relative imports** between slices (the project already
  runs build-free; FSD is just the folder discipline).
- Each slice's `index.js` re-exports its public surface — the no-build stand-in for FSD's public API.
- `app/` lists the load/wire order explicitly (the one place that knows about everything).
- Optional: a tiny lint/check script asserting the import rule (no `features/*` importing
  `features/*`) — wire it into `balance-sim`'s CI gate.

## How `derived()` fits

Entities own their slice of state. `features/*` mutate their own entity state through the entity's
public API. The aggregate **`derived()`** (effective stats from all sources) lives in `app/` (or
`shared/model`) because it composes across entities/features — it's the one legitimate cross-cutting
read, and it stays pure (recompute, never cache).

## Skill → slice map (the decomposition IS the architecture)

| Skill | Lives in |
|---|---|
| `web-game-foundation` | `app/` (boot, loop, wiring) + `shared/` (assets, audio bus, api, config) + tooling (build/capacitor) |
| `game-ui-ux` | `shared/ui` (tokens, modal shell) + `widgets/*` (components) + `pages/*` (screens) |
| `gamefeel-juice` | `shared/lib/juice` (helpers used by features/widgets) |
| `procedural-audio` | `shared/audio` |
| `art-gen-2d` / `vfx-import` | `shared/assets` (+ generation tooling) |
| `char-3d-meshy` / `char-3d-tripo` | `shared/lib` (loaders) + `entities/hero` (model) + tooling |
| `hero-roster` | `entities/hero` + `pages/roster` |
| `stat-upgrade` | `features/stat-upgrade` + `entities/hero` |
| `equipment-gear` | `features/equip-gear` + `entities/item` + `widgets/paper-doll` |
| `lootbox-gacha` | `features/open-lootbox` + `entities/box` + `widgets/chest-row` |
| `liveops-retention` | `features/daily-quest`, `features/login` + `entities/quest`, `entities/rival` |
| `matchmaking` | `features/matchmaking` + `entities/opponent` |
| `replayability-modes` | `features/run`, `features/draft` + `entities/modifier`, `entities/boon` (+ affix hooks the engine reads) |
| `social-viral` | `features/share` + `shared/lib/recorder` |
| `online-backend` | `shared/api` (client) + backend tooling |
| `localize` | `shared/i18n` (runtime + locale registry + strings) + `widgets/lang-switcher` + `pages/settings` |
| `balance-sim` | tooling (sim + the import-rule lint) |

## Rules

- **One way imports.** `app → pages → widgets → features → entities → shared`. Never up; never
  feature↔feature.
- **Public API per slice** (`index.js`); never deep-import another slice's internals.
- **Features are isolated** — adding/removing a feature = adding/removing one `features/*` slice + its
  registration in `app/` + a page/widget mount. Nothing else changes.
- **`shared/` has no business logic** — pure infra. Game rules live in `entities`/`features`.
- **Tunables in `shared/config`** (the old `data.js`); the source of truth, imported downward by all.

## Pairs with

`web-game-foundation` (scaffolds this skeleton), `game-builder` (assembles the chosen slices into
it), every feature skill (each names the slice it occupies, above), `balance-sim` (CI lint for the
import rule).
