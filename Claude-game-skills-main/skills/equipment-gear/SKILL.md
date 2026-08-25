---
name: equipment-gear
description: >-
  An equipment / gear system with a paper-doll: items occupy slots on a character, each item rolls
  stats and belongs to a SET that grants escalating bonuses at 2/4/6 pieces, with equip / unequip /
  upgrade / recycle and a stat-bundle output. Rendered as a paper-doll (character centered, slots
  around it) with an in-place slot picker. The stat contribution is a flat bundle, decoupled from any
  specific combat formula. USE whenever adding equipment / gear / loadouts, item slots with set
  bonuses, a paper-doll inventory screen, equip/unequip/upgrade/salvage flows, or stat-rolling
  items. Bundles sets.json (set schema) + the gear math (gear.reference.js) + locker.js (paper-doll
  UI). Pairs with lootbox-gacha (item drops), hero-roster (who wears it), game-ui-ux (paper-doll +
  rarity frames), and gdd-builder (set-bonus balance). Do NOT use for stat-point upgrades
  (stat-upgrade) or the chest economy (lootbox-gacha).
---

# Equipment & Gear (paper-doll + sets)

The "equip items into slots, chase set bonuses" system. Items roll stats and belong to sets;
completing 2/4/6 pieces of a set escalates a bonus. Distilled from Slapstick's gear layer.

## Interview first (AskUserQuestion)

Before building, ask with `AskUserQuestion` (infer from the GDD if present):
- **Slots** (single) — `3` · `6` · `8+`
- **Set bonuses** (single) — `Yes (2 / 4 / 6 pieces)` · `No (standalone items)`
- **Rarity stat rolls** (single) — `Yes (rolled by rarity)` · `No (fixed stats)`

Use the answers to define the slot list + grouping, `sets.json` (or skip sets), and the `statRoll`
ranges.

## Bundled

- `scripts/sets.json` — the SET schema by example: each set has a `statHint` + bonuses at 2/4/6
  pieces.
- `scripts/gear.reference.js` — node-safe math: `SETS`, `deriveGear(equipped)` (sums item stats +
  active set bonuses → a flat stat bundle), `statRoll(...)` (roll an item's stats by rarity).
- `scripts/locker.js` — the paper-doll UI (equip/unequip/upgrade/recycle + slot picker).

## Data model

- **Slots:** a fixed set of equip slots (Slapstick: 6 — glove/ring/oil/wristband/bracelet/charm,
  grouped left/right on the doll). Define your slots per game.
- **Item:** `{ id, slot, setId, rarity, stats:{...} }` — `stats` rolled by `statRoll` at drop time.
- **Set bonus:** owning N pieces of a `setId` activates the 2/4/6 tier bonus. `deriveGear` counts
  equipped pieces per set and adds the highest reached tier.

## Operations

- `equip(item)` / `unequip(slot)` — one item per slot; swapping returns the old item to inventory.
- `upgrade(item)` — level an item's stats (cost curve).
- `recycle(item)` — salvage to dust/currency.
- `deriveGear(equipped)` → the **flat stat bundle** the host game's `derived()` consumes.

## Decoupling from combat

Like `stat-upgrade`, gear outputs a stat bundle; combat usage lives in `derived()`. `derived()===null`
(bots/sims) → neutral → balance invariant. So a game can adopt gear without a specific combat model.

## Per-game config

1. Define your slots + slot grouping for the paper-doll.
2. Author `sets.json` (sets, `statHint`, 2/4/6 bonuses).
3. Tune `statRoll` ranges per rarity + the upgrade cost curve.
4. Decide recycle outputs.

## UI — the paper-doll

`84px / 1fr / 84px` grid: character centered (avatar + name + ⚡power), 3 slots each side grouped by
family; tap a slot → an in-card overlay picker listing items for that slot + "unequip". Item art =
`set.<setId>`; empty slot = `slot.<name>` placeholder. Full recipe in `game-ui-ux` →
`components.md`.

## Rules

- **One item per slot; set bonuses count equipped pieces only.**
- **Items come from elsewhere** (`lootbox-gacha` drops, shop) — this skill manages wearing/upgrading,
  not the drop economy.
- **Audit set bonuses** with `gdd-builder` (every set's pieces exist; bonus totals within budget).

## Pairs with

`lootbox-gacha` (item drops), `hero-roster` (the wearer + ⚡power readout), `game-ui-ux` (paper-doll +
rarity frames), `gdd-builder` (set-bonus balance), `stat-upgrade` (the other power axis, separate).
