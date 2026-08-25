---
name: stat-upgrade
description: >-
  A "Capybara Go"-style stat-upgrade progression: spend currency to level a few core stats (e.g.
  ATK/HP/DEF), with a GATE that forces balanced investment (each rank caps at a band; you must raise
  ALL stats to the band cap before the next band opens) plus an accumulating milestone track that
  pays out rewards as total levels climb. This prevents one-stat min-maxing and gives a satisfying
  "raise everything evenly → claim a milestone" loop. The stats are generic and the system outputs a
  flat stat bundle, so it's decoupled from any specific combat formula. USE whenever adding a
  spend-currency-to-upgrade-stats system, talent/upgrade tracks with even-investment gating, a
  level-up economy with milestone rewards, or an early-game power system before gear. Bundles the
  upgrade math (gear.reference.js). Pairs with hero-roster (per-character upgrades), game-ui-ux (the
  upgrade screen + milestone bar), and gdd-builder (cost-curve balance). Do NOT use for equipment
  (equipment-gear) or lootbox stat drops (lootbox-gacha).
---

# Stat Upgrade (Capybara-style gated progression)

A simple, sticky upgrade loop: level a few core stats with currency, but a gate forces you to raise
them **evenly**, and a milestone track rewards total progress. Distilled from Slapstick's ATK/HP/DEF
upgrade (itself ported from Capybara Go's talent gating).

## Interview first (AskUserQuestion)

Before building, ask with `AskUserQuestion`:
- **Core stats** (single) — `ATK / HP / DEF` · `Custom set` · `Single power value`
- **Even-investment gate** (single) — `Yes (Capybara-style band gate)` · `No (free spend)`
- **Milestone reward track** (single) — `Yes (accumulating bar)` · `No`

Use the answers to set `HERO_STATS`, `STAT_GATE` (band size or off), and whether to wire
`UPGRADE_MILESTONES`.

## Bundled

- `scripts/gear.reference.js` — the node-safe math: `HERO_STATS` (e.g. `['atk','hp','def']`),
  `HERO_STAT_MAX`, `STAT_UP` (per-level value per stat), `statUpCost(stat,lvl)` (geometric curve),
  `statUpValue`, `STAT_GATE` (band size, e.g. 5), `statBandCap(levels)`, `statCanUp(stat,levels)`,
  and `UPGRADE_MILESTONES` (the accumulating reward track).

## The even-investment gate

The whole point: you can't dump everything into one stat.

- A **band** is `STAT_GATE` levels wide (Slapstick = 5). Within the current band each stat is free to
  raise up to the band cap.
- `statBandCap(levels) = min(MAX, floor(min(levels)/GATE)*GATE + GATE)` — the ceiling for *every*
  stat right now is set by the **lowest** stat.
- To break past a milestone you must bring **all** stats to the band cap. `statCanUp` returns false
  for a stat already at the band cap until the laggards catch up.
- Result: investment stays balanced; no degenerate one-stat builds.

## The milestone track

Because the gate forces even leveling, `totalLevels == tier*GATE*nStats` exactly when all stats hit a
tier. So a single **accumulating bar** (`UPGRADE_MILESTONES`: total 15/30/45/… → reward coin/gem/
shard, increasing) reads cleanly:

- `upTotalLevels`, `upMilestoneState`, `claimUpMilestone` (claim-loop to catch up multiple tiers).
- Save `upMilestones:{id:tierClaimed}`; auto-migrate via `Object.assign`.
- If you have prestige/reset, **don't reset the milestone claims** (anti-farm) — only the stat levels
  reset, so re-grinding doesn't re-pay milestones until you pass the old tier again.

## Decoupling from combat

`upgradeStat` produces a **flat stat bundle** (e.g. `atkFlat`, `hpFlat`, `defFlat`). How combat uses
it is the host game's `derived()`. For bots/sims, `derived()===null` → the bundle is zero → balance
is invariant. So this skill is reusable with any (or no) combat math.

## Per-game config

1. Pick your core stats + `HERO_STAT_MAX` + `STAT_GATE` band size.
2. Tune `STAT_UP` per-level values + `statUpCost` curve.
3. Define `UPGRADE_MILESTONES` (totals → rewards).
4. Decide prestige interaction (reset levels, keep milestones).

## UI

3 stat cards with cost + value, a locked state when a stat hits the band cap ("raise the others
first"), and the milestone bar with claimable nodes — see `game-ui-ux` → `components.md`. A forced
first-upgrade tutorial (FTUE coach-mark) pairs well on the first loss.

## Pairs with

`hero-roster` (per-character upgrades), `game-ui-ux` (screen + milestone bar + FTUE), `gdd-builder`
(cost-curve + milestone-reward economy audit), `equipment-gear`/`lootbox-gacha` (other power sources,
kept separate).
