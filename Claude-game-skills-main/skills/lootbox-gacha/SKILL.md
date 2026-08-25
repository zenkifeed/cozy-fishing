---
name: lootbox-gacha
description: >-
  A Clash-Royale-style lootbox + gacha system for any game: collectible chests that unlock on
  timers in a SEQUENTIAL queue (only the front chest counts down; the rest wait), gem-skip to rush a
  timer, weighted gacha rolls with rarity odds (and optional pity), and a generic reward payload
  (currencies + items + permanent-stat drops) revealed in a juicy open animation. The reward payload
  is decoupled from combat — a chest grants whatever you define (coins, gems, items, cosmetics), so
  it drops into any game. USE whenever adding loot boxes / chests / crates, a gacha or summon system,
  timed reward containers, a chest queue + skip-with-premium-currency economy, drop tables with
  rarity weights, or an open/reveal flow. Bundles the box math (gear.reference.js) + economy.json
  box config. Pairs with game-ui-ux (the chest row + reveal components) and gdd-builder (drop-table
  balance). Do NOT use for the equipment stat system itself (equipment-gear) or hero summon-by-shards
  if that's really a roster unlock (hero-roster).
---

# Lootbox & Gacha

The collectible-chest + gacha loop proven on Slapstick, packaged so any game can drop it in. Two
parts: the **box queue/economy** (timers, skip, slots) and the **gacha rolls** (weighted odds →
reward payload). The payload is generic, so it's not tied to combat.

## Interview first (AskUserQuestion)

Before building, ask with `AskUserQuestion` (infer from the GDD economy if present):
- **Box tiers** (single) — `1 type` · `2–3 tiers` · `4+ tiers (CR-style)`
- **Reward types** (multiSelect) — `Coins` · `Premium currency` · `Items` · `Permanent stats`
- **Timer model** (single) — `Instant open` · `Short timers` · `CR-style sequential queue + gem skip`
- **Pity guarantee** (single) — `Yes (rare every N opens)` · `No`

Use the answers to shape `BOX_TYPES` (tiers + timers), the payload fields (drop `stat` if no
persistent stats), the queue/skip behavior, and whether to add a pity counter.

## Bundled

- `scripts/gear.reference.js` — the node-safe data+math source of truth: `BOX_TYPES` (per-tier
  hours, coin range, gem `[chance,min,max]`, `statChance`), `BOX_STAT_POOL` + `rollBoxStat(box)`,
  `openBox(box, rng)` → `{ items, shard, coin, gem, stat }`, and the rarity/roll helpers.
- `scripts/economy.json` — the source-of-truth box config (`boxTypes.timeHours`, odds) that the GDD
  build + audit read. Keep `gear.js` `BOX_TYPES.hours` and `economy.json` `timeHours` in sync.

## The box queue (Clash-Royale model)

Chests occupy a small number of slots and unlock **one at a time, left→right** — NOT parallel
timers:

- Data: in `s.boxes`, **only `boxes[0]`** (leftmost) has a `readyAt` (counting or ready). Every later
  chest is `readyAt:null` = **queued**.
- `addBox()` arms a timer only when a slot is empty; otherwise it pushes `readyAt:null`.
- `_armFirstBox()` starts the next chest's timer when the front one is opened.
- `openBoxSlot(idx)` → grants `openBox()`, then `_armFirstBox()`.
- `skipBox(0)` spends gems to finish the front timer (cost scales with time left, e.g. ~8 gem/hour →
  4/12/32/64 per tier). Only the active (idx 0) chest is skippable; others return `queued`.
- `_normalizeBoxes()` runs in `load()` to migrate old saves (collapse any multi-timer state to just
  `boxes[0]` counting).

> Slapstick's timer ramp is **0.5 / 1.5 / 4 / 8h** (deliberately smoother than CR's 3/8/12/24h) —
> tune `BOX_TYPES.hours` per game's pacing.

## Gacha rolls → generic reward payload

`openBox()` returns a payload the game grants however it likes:

- `items` — weighted by rarity odds per box tier (rarer box → better odds). Add a **pity** counter if
  you want a guaranteed rare every N opens.
- `coin` / `gem` — scaled by tier (gem is rare: a `[chance,min,max]` roll).
- `stat` — an optional permanent-stat drop (`rollBoxStat`), if your game has persistent stats.

**Decoupling note:** the payload is just data. In Slapstick `stat`/items feed combat-derived stats,
but that wiring lives in the host game's `derived()` — the lootbox itself doesn't know about combat.
For a non-combat game, drop the `stat` field and grant coins/items/cosmetics.

## Per-game config

1. Define `BOX_TYPES` (tiers, timers, coin/gem ranges, item odds) for your economy.
2. Define your drop table (item pool + rarity weights); optionally a pity rule.
3. Decide the reward payload shape (drop `stat` if no persistent stats).
4. Pick slot count + skip cost curve.

## UI

The chest row (4 states: ready / unlocking+skip / queued / empty), the "queue full" warning, and the
juicy open-reveal are in `game-ui-ux` → `components.md`. Funnel the reveal through the **one shared
reward-reveal** (also used by IAP/quest/login).

## Rules

- **Sequential, not parallel.** Only the front chest counts down — this is the CR psychology;
  parallel timers kill the "open a slot to start the next" loop.
- **Skip only the active chest.** Queued chests can't be gem-skipped.
- **Seed the RNG** for deterministic preview/replay where you need it.
- **All randomness through one roll fn**; audit drop tables with `gdd-builder` (every reward exists,
  odds sum to 1).

## Pairs with

`game-ui-ux` (chest row + reveal), `gdd-builder` (drop-table/economy audit), `web-game-foundation`
(the shared reward reveal also serves IAP). `equipment-gear`/`hero-roster` often consume the items a
chest drops.
