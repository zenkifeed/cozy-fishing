---
name: balance-sim
description: >-
  Lock a game's balance with Monte-Carlo simulation on the REAL engine plus headless gates: run
  thousands of fixed-seed matches/runs through the actual game logic to measure win-rates, spreads,
  and outcome distributions; verify data hasn't drifted from the design source of truth; and wire it
  all as a CI gate so a balance regression fails the build. USE whenever verifying or tuning game
  balance, simulating matches/runs to check win-rates or a roster's power spread, checking that
  data/config matches the design, adding a balance/feature regression test, or setting up a CI gate
  for game data. Bundles balance_sim.mjs + mm_sim.mjs + premium_sim.mjs + check_data_sync.mjs. Pairs
  with gdd-builder (the audit/normalize gates) and matchmaking (the win-rate band). Do NOT use for
  designing the balance numbers themselves (gdd-builder) or for non-deterministic playtest analytics.
---

# Balance Simulation Harness

Don't guess whether a change broke balance — **simulate it on the real engine** and gate the build.
Distilled from Slapstick's sim + test harness (which holds a 20-hero spread to ~10.7 points and a
~50% same-skill win-rate).

## Interview first (AskUserQuestion)

Before building, ask with `AskUserQuestion`:
- **What to verify** (multiSelect) — `Win-rate by tier` · `Roster power spread` · `Economy pacing` ·
  `Data drift (config vs design)`
- **CI gate** (single) — `Yes (fail the build on regression)` · `No (run on demand)`

Use the answers to pick which sims to wire, the assertion bands (from the GDD targets), and whether to
add the GitHub Actions gate.

## Bundled

- `scripts/balance_sim.mjs` — Monte-Carlo over the **real combat/engine** with a **fixed seed**:
  runs many matches and reports win-rate by tier, roster power spread, and upset rate.
- `scripts/mm_sim.mjs` — simulates the matchmaking policy → resulting win-rate distribution (shared
  with the `matchmaking` skill).
- `scripts/premium_sim.mjs` — simulates the monetization/progression curve (e.g. f2p vs payer pacing).
- `scripts/check_data_sync.mjs` — verifies the runtime `data.js`/config matches the design source of
  truth (`data/*.json`), catching drift between design and engine.

## The pattern (reusable, engine-agnostic)

1. **Run the real engine, not a model of it.** The sim imports the actual game logic so what it
   measures is what ships. (Slapstick's sims run the real `resolve`/`makeSide`.)
2. **Fix the seed.** Deterministic RNG → reproducible numbers → a diff in the result *is* a real
   balance change, not noise.
3. **Neutralize player-power for baseline.** When `derived()===null` (no upgrades/gear), the path is
   byte-identical, so feature systems (`stat-upgrade`, `equipment-gear`, `lootbox-gacha`) can't
   silently shift the baseline — they only matter when a real save is passed.
4. **Assert a target.** Same-skill ≈ 50%, tier gap within a band, roster spread under N points, upset
   rate in the intended range. A run prints the numbers; the test fails if they leave the band.

## Verifying variety / replay systems (`replayability-modes`)

When the game adds mutators, a roguelite run, loadouts, or boss phases, the sim is what proves they
didn't quietly break balance:

- **Per-affix sweep.** Run *each symmetric affix* × the roster matrix; gate roster spread within band
  (Slapstick: ≤ 12 pts) and same-skill win-rate ~50%. A by-product worth printing: the avg-turns per
  affix — it shows variety is real (Slapstick's 4 affixes span 9.8 → 13.1 turns) while staying fair.
- **Isolation proof.** Assert the **base win-rate is identical with the feature off vs on** (every
  engine hook gated on `if (mods)`). Slapstick holds 50.1% / 50.0% across all five added systems —
  that equality *is* the regression test that a new mode can't move core balance.
- **Run sim.** A separate deterministic sim for the roguelite loop (e.g. `*_run_sim.mjs` mirroring
  `balance_sim.mjs`): report full-clear % by player-skill tier + boss-phase beat rate, so "every run
  rewards, skill raises the clear rate" is measured, not assumed.
- **Loadout/boon spread.** With a loadout/skill-swap system, sim the min-max build spread and gate it
  near the no-loadout baseline so a dominant build can't open up (Slapstick: 22.2 vs 21.7 baseline).

## CI gate

Wire the sims + `check_data_sync.mjs` + your feature tests as a gate on PR/push (Slapstick uses a
GitHub Actions workflow). A balance regression or a data drift then **fails the build** instead of
shipping. Keep the feature/assert test headless (no DOM/browser imports) so CI stays fast and
reliable — the node tools are the trustworthy source of truth when the browser preview is flaky.

## Per-game config

1. Point `balance_sim.mjs` at your engine + define the scenarios (matchups/tiers to sample).
2. Set the assertion bands (win-rate, spread, upset rate) from your design targets.
3. Map `check_data_sync.mjs` to your runtime-config ↔ design-data pair.
4. Add the workflow to CI.

## Rules

- **Real engine + fixed seed**, always — otherwise the numbers don't mean anything.
- **Headless only** — sims/tests must not import browser-only modules (sound/scene/net), so CI and
  local runs match.
- **Assert bands, not exact values** — first-pass numbers; structural pass ≠ tuned fun (say so).
- **Neutral baseline** — verify feature systems leave the no-save baseline invariant.

## Pairs with

`gdd-builder` (the economy/balance *audit + normalize* gates — design-side; this is the
engine-simulation side), `matchmaking` (shares `mm_sim.mjs`; verify the win-rate band),
`replayability-modes` (the per-affix sweep, run sim, and isolation proof verify its mutators/run/
loadout), `web-game-foundation` (CI wiring).
