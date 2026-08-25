---
name: game-builder
description: >-
  Interactive wizard that builds a new web/mobile game fast by asking the user a few questions and
  checkboxes, then assembling the matching reusable skills into a Feature-Sliced Design project. The
  user just picks genre, art pipeline, monetization, audio, languages, and which feature systems they
  want (roster, upgrade, equipment, lootbox, liveops, matchmaking, social, online) — and this
  orchestrates fsd-game-architecture + web-game-foundation + the selected feature skills + localize +
  game-ui-ux + gamefeel-juice into a runnable scaffold. It ALWAYS requires a design first — it consumes the
  gdd-builder output (data/*.json) as the build's source of truth, and runs gdd-builder first if none
  exists. USE whenever the user wants to start / scaffold / spin up a
  NEW game project, "build me a game", a guided/wizard game setup, or to assemble the reusable game
  skills by choosing options. Also triggers on "/game-builder" and "/new-game". Do NOT use for adding
  one feature to an existing game (invoke that feature's skill directly) or for design docs
  (gdd-builder).
---

# Game Builder (wizard)

A guided assembler: ask the user a handful of choices, then compose the reusable game skills into a
clean **Feature-Sliced Design** project. The point is speed — the user answers/checks boxes, you wire
the slices.

## Step 0 — Require a GDD first (HARD GATE — always)

A game can't be assembled from nothing. **Before the interview, require the `gdd-builder` output**
(`data/*.json` + the GDD) as the source of truth:

- **Check** the project for `data/*.json` (and `GDD.html`/`docs/`). If present → that's the design;
  read it and **derive** genre, the feature systems present, the economy/monetization model, and the
  content rosters from it. Those become `shared/config` in the FSD scaffold.
- **If absent** → tell the user game-builder needs a design first, and **invoke `gdd-builder`** now
  (it runs its own interview + produces `data/*.json`). Only proceed once the GDD exists.
- Surface this as the **first interview question** so the user chooses explicitly.

This keeps the build data-driven: the GDD's numbers/rosters drive the scaffold, art manifest, and
balance — nothing is invented in the builder.

## Step 1 — Interview (use the AskUserQuestion tool)

Run these as `AskUserQuestion` calls (it renders as selectable options / checkboxes). Respect the
2–4-options-per-question limit; use `multiSelect: true` for the checkbox questions.

**Round 0 — the GDD gate (ask FIRST):**
0. **Design source** (single): `Có GDD rồi (point game-builder vào data/*.json)` ·
   `Chưa — chạy gdd-builder trước` · `Concept ngắn — chạy gdd-builder để dựng nhanh`.
   If anything but the first → run `gdd-builder` and resume here when `data/*.json` exists.

**Round 1 — only the build-specific questions the GDD doesn't already answer** (one AskUserQuestion
call). Genre, feature systems, and monetization come from the GDD — **don't re-ask them**; only ask:
1. **Art pipeline** (single): `2D art (nano banana 2)` · `2D + 3D characters` · `Procedural only
   (SVG-path icons, no art yet)`
2. **Audio** (single): `Procedural SFX + BGM` · `None for now`
3. **Target** (single): `Web only` · `Web + Capacitor (Android/iOS store)`
4. **Languages** (single): `Single language (no i18n)` · `Multi-language (localize: auto-detect device
   language + manual switch in Settings)`. If multi → confirm which locales to ship now (the GDD's
   target markets, default `en` + the player's market; Arabic/RTL not supported).
5. (if `2D + 3D`) **3D backend** (single): `Meshy` · `Tripo` (default Meshy)

**Confirm the feature set read from the GDD** (show the systems you detected → roster/upgrade/
equipment/lootbox/liveops/matchmaking/social/online) and let the user toggle any off, rather than
asking from scratch. If the GDD is missing a system the user wants, note it goes back to gdd-builder.

## Step 2 — Map answers → skills

Genre, the feature systems, and the monetization model come from the **GDD** (Step 0), not from
re-asking; the rows below for those are driven by what `data/*.json` contains. The art/audio/target
rows come from the Round-1 build questions.

| Answer / GDD signal | Apply skill → into FSD slice |
|---|---|
| (always) | **`gdd-builder`** output → `shared/config` · then **`fsd-game-architecture`** (skeleton) · then **`web-game-foundation`** (`app/` + `shared/`) |
| Art: 2D | `art-gen-2d` → `shared/assets` |
| Art: + 3D | `char-3d-meshy` (or `char-3d-tripo`) → `shared/lib` + `entities/hero` |
| Monetization: ads/IAP/pass | `web-game-foundation` monetization layer (`monetize.js` config) |
| Audio: procedural | `procedural-audio` → `shared/audio` |
| Languages: multi | `localize` → `shared/i18n` + `widgets/lang-switcher` (init in `app/boot`, switcher on `pages/settings`) |
| Roster | `hero-roster` → `entities/hero` + `pages/roster` |
| Stat upgrade | `stat-upgrade` → `features/stat-upgrade` |
| Equipment | `equipment-gear` → `features/equip-gear` + `widgets/paper-doll` |
| Lootbox | `lootbox-gacha` → `features/open-lootbox` + `widgets/chest-row` |
| Daily quests/login | `liveops-retention` → `features/daily-quest` + `features/login` |
| Matchmaking/rivals | `matchmaking` → `features/matchmaking` |
| Mutators/roguelite run/draft/boss-phases/loadout | `replayability-modes` → `features/run` + `entities/modifier` |
| Share/viral | `social-viral` → `features/share` |
| Online board/clans | `online-backend` → `shared/api` + backend |
| (always, last) | **`game-ui-ux`** (the requirements GATE + screens/widgets) + **`gamefeel-juice`** (polish) |
| (if balance) | `balance-sim` (sim + import-rule lint in CI) |

## Step 3 — Build order

1. **`gdd-builder`** — REQUIRED FIRST (Step 0 gate). Ensure `data/*.json` + the GDD exist; if not,
   run gdd-builder now. Load `data/*.json` into `shared/config` as the build's source of truth.
2. **`fsd-game-architecture`** — create the `src/{app,pages,widgets,features,entities,shared}`
   skeleton.
3. **`web-game-foundation`** — scaffold `app/` (boot + loop + save) + `shared/` (asset loader, config,
   audio bus, api). Add web-ship; add Capacitor + tracking + monetization per the target answer + the
   GDD's monetization model.
4. **`localize`** (if multi-language) — set up `shared/i18n` and call `I18n.init()` at the TOP of
   `app/boot`, BEFORE any UI renders, so every later slice can use `I18n.t()` and first-launch
   device-language detection works. From here on, screens key their strings instead of hardcoding.
5. **Each feature skill the GDD contains** (confirmed in the interview) — drop into its slice
   (entities + features + widgets), wiring only through public APIs (FSD import rule), seeded by the
   GDD's rosters/numbers.
6. **Art** (`art-gen-2d` / `char-3d-*`) — generate the pack; everything stays playable meanwhile via
   the fallback (UI icons are inline SVG-path by default per `game-ui-ux`; generated PNG art injects
   over them once loaded).
7. **Audio** (`procedural-audio`).
8. **`game-ui-ux`** — apply the **mandatory requirements gate** (required screens incl. main menu +
   settings, folder/feel/UX hygiene) + build the screens/widgets for the chosen features. If `localize`
   is in, mount the `lang-switcher` on the Settings screen and key all screen strings.
9. **`gamefeel-juice`** — layer the feel (3-channel feedback, impact timing).
10. **Verify** — run the dev server, click the core loop, check the `game-ui-ux` acceptance checklist,
   run `balance-sim`/feature tests if present.

## Rules

- **GDD first, always.** Never scaffold without `gdd-builder`'s `data/*.json`. No GDD → run
  gdd-builder, then build. The GDD is the single source of truth for genre, features, economy, and
  rosters; the builder invents nothing.
- **Ask first, build second.** Don't assume the feature set — read it from the GDD, confirm in the
  interview.
- **FSD throughout.** Every skill lands in its slice (see `fsd-game-architecture`'s map); honor the
  downward-only import rule so the project stays maintainable.
- **Playable-first.** Scaffold runs after step 2; each feature + art is an additive slice that
  degrades gracefully.
- **One slice = one feature** — a later "remove feature X" is deleting one `features/*` slice + its
  registration, nothing else.
- **Confirm secrets are user-supplied** (Gemini/Meshy/Tripo keys, ad/IAP ids) — never hard-code or
  ask for them in chat.

## Pairs with

`fsd-game-architecture` (the skeleton), `web-game-foundation` (the backbone), every feature skill
(the slices), `localize` (multi-language layer), `game-ui-ux` + `gamefeel-juice` (polish),
`gdd-builder` (design-first path).
