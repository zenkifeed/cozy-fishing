---
name: hero-roster
description: >-
  A collectible character/hero roster system for any game: a data-driven roster of characters each
  with rarity, archetype, a passive/trait, and unlock state, rendered with rarity frames and
  portraits, plus owning/unlocking/selecting and a roster (collection) screen. Characters are pure
  data (id, name, rarity, passive) the engine loops over, so it works for heroes, units, pets,
  cards, or any "collect and pick a character" game. USE whenever adding a hero/character roster or
  collection, a unit/pet/card list with rarities, a character-select screen, unlock-by-shards or
  buy-to-own characters, or rarity-framed portraits. Bundles a heroes.json schema example +
  portraits.js. Pairs with art-gen-2d (character art), game-ui-ux (rarity frames + roster screen),
  and lootbox-gacha (shards/dupes). Do NOT use for per-character stat upgrades (stat-upgrade) or
  gear (equipment-gear) — those are separate opt-in skills.
---

# Hero / Character Roster

The "collect characters, pick one" system: a roster as data + rarity + portraits + unlock/select.
Generic enough for heroes, units, pets, or cards — only the flavor changes.

## Interview first (AskUserQuestion)

Before building, ask with `AskUserQuestion` (infer from the GDD roster if present):
- **Roster size** (single) — `Handful (≤8)` · `Dozens` · `Hundreds`
- **Rarity tiers** (single) — `2–3` · `4–5` · `6+`
- **Unlock method** (multiSelect) — `Buy with currency` · `Shards / gacha` · `Progression unlock`

Use the answers to shape `heroes.json` scale, the `RARITY` map, the starter set, and which unlock
paths to wire.

## Bundled

- `scripts/heroes.json` — the roster schema by example: each entry `{ id, name, rarity, archetype,
  passive:{key,...}, emoji/flavor, ... }`. This is the **single source of truth** the engine loops
  over and the art manifest derives from.
- `scripts/portraits.js` — renders a character portrait, **preferring generated art** (`avatar.<id>`)
  and falling back to a procedural/3D render, with rarity framing.

## Data model

A character is plain data — keep it that way:

```js
{ id:'hero_chad', name:'Chad', rarity:'legendary', archetype:'bruiser',
  passive:{ key:'thick_skin', value:0.08 },  // an engine reads `passive.key`; the trait logic lives in the game
  emoji:'🦍' }                                 // flavor (kept OUT of any icon map so it passes through)
```

- **`id`** is stable and becomes the asset id (`hero.<id>`, `avatar.<id>`) — keeps art in sync
  (`art-gen-2d`).
- **`rarity`** drives the frame + color + the gacha/shop odds. Define a `RARITY` map once
  (`{key:{color,name}}`) and render from it everywhere (`game-ui-ux` → rarity frames).
- **`passive`/trait** is a key the game interprets; the roster skill just carries the data, so it
  stays decoupled from combat.

## Ownership & selection

- `STARTER_HEROES` = the owned-at-start subset; the rest are locked.
- `unlockHero(id)` (buy, shard-complete, or reward), `owned` set, `selected` id.
- A **roster / collection screen** lists owned + locked (silhouette + unlock condition), tap to
  select; rarity-framed cards.

## Per-game config

1. Author `heroes.json` for your cast (ids, rarities, archetypes, passives).
2. Define the `RARITY` map (colors + labels + odds).
3. Decide starter set + unlock methods (buy / shards via `lootbox-gacha` / progression).
4. Generate art with `art-gen-2d` (ids drive the manifest).

## Rules

- **Roster is data, traits are logic.** The skill carries `passive.key`; the game decides what it
  does — keeps the roster reusable across genres and out of combat.
- **Stable ids** — renaming an id breaks art + save references. Rebrand the `name`, never the `id`.
- **One rarity map** drives frames, odds, and shop pricing — don't hardcode rarity colors at call
  sites.

## Pairs with

`art-gen-2d` (portraits/full-body art by id), `game-ui-ux` (rarity frames + collection screen),
`lootbox-gacha` (shards/dupes unlock characters), `stat-upgrade` + `equipment-gear` (per-character
power, kept separate so a game can have a roster without either).
