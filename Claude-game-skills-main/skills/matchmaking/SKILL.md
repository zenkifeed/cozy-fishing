---
name: matchmaking
description: >-
  Emotional / form-based matchmaking for any game with opponents: pick the next opponent's
  DIFFICULTY by the player's recent form (streaks, momentum) to keep their win-rate inside a target
  band, with a capped upset chance so wins feel earned and losses don't tilt — plus a rival/nemesis
  layer (a recurring opponent who "comes back for revenge", with a cap so it doesn't loop forever).
  It only selects opponent difficulty; it is decoupled from the combat resolution itself, so it
  drops onto any 1v1/PvE/async game. Includes a Monte-Carlo sim to tune the target band. USE
  whenever choosing opponents/levels by player skill or form, implementing rubber-banding / dynamic
  difficulty, a win-rate target band, a nemesis/rival system, or tuning matchmaking fairness. Bundles
  mm_sim.mjs. Pairs with liveops-retention (rivals leaderboard), balance-sim (Monte-Carlo harness),
  and gdd-builder (difficulty curve). Do NOT use for the combat engine itself or for real
  server-authoritative ranked matchmaking with live players (that needs a backend).
---

# Matchmaking (form-based opponent selection)

Choose **how hard the next opponent is** based on how the player is doing, to hold their win-rate in
a satisfying band — wins feel earned, losses don't spiral. Distilled from Slapstick's emotional
matchmaking + rival system. It picks *difficulty*, not the fight, so it's combat-agnostic.

## Interview first (AskUserQuestion)

Before building, ask with `AskUserQuestion`:
- **Win-rate band** (single) — `Forgiving (60–70%)` · `Balanced (50–60%)` · `Hardcore (~50%)`
- **Upsets** (single) — `Yes, capped (~10–15%)` · `No (deterministic)`
- **Rival / nemesis system** (single) — `Yes (revenge, capped)` · `No`

Use the answers to set the target band, the upset cap, and whether to wire the rival layer. Tune with
`mm_sim.mjs`.

## Bundled

- `scripts/mm_sim.mjs` — a Monte-Carlo simulation that runs many matches under a candidate policy and
  reports the resulting win-rate distribution, so you tune the band on data, not vibes.

## The model

- **Target win-rate band.** Define the feel you want (e.g. 55–65% overall; higher right after a loss,
  lower on a hot streak). The selector nudges opponent difficulty toward keeping the player inside it.
- **Form-based nudge.** Read recent results (win/loss streak, momentum). On a losing streak, soften
  the next opponent (a "mercy" pick); on a winning streak, stiffen it. This is rubber-banding done
  emotionally rather than mechanically.
- **Capped upset chance.** Keep a bounded probability of an against-the-odds result (both directions)
  so outcomes never feel scripted — Slapstick keeps ~10–15% upsets.
- **Rival / nemesis layer.** A specific opponent who beat you "comes back for revenge" and is
  highlighted. Cap the revenge loop (a max number of times they can re-challenge) so it resolves and
  doesn't repeat forever — Slapstick clears the nemesis after **2 failed revenge losses**, and any win
  clears it instantly.

### Form → segments (a concrete pyramid)

Don't compute a continuous difficulty curve — map form to a few **named segments**, each a difficulty
scale + a luck coefficient + a mood, picked by a priority-ordered `when(form)`. Slapstick's example
(`form = {matches, winStreak, lossStreak}`):

| Segment | `when` | difficulty | luck× | feel |
|---|---|---|---|---|
| **ease** | `matches < 4` (new player) | ~0.74 | 1.5 | onboarding ramp |
| **mercy** | `lossStreak ≥ 2` | ~0.80 | 2.0 | comeback / anti-tilt |
| **boss** | `winStreak ≥ 4` | ~1.16 | 0.85 | punish a hot streak |
| **rival** | `winStreak ≥ 2` | ~1.08 | 0.95 | a real test |
| **fair** | default | 1.00 | 1.0 | even match |

First-N-matches onboarding is a *composite* hook: a weaker opponent **and** elevated luck, so early
wins land and the player gets hooked. (Tune the exact scales with `mm_sim.mjs`.)

- **Pre-match "omen" hook.** Have the selector also return a short **mood/omen string** for the UI to
  show before the fight ("🍀 luck's with you", "💀 nemesis — no mercy"). Telegraphing which lane
  they're in turns invisible rubber-banding into *felt* emotional framing — it's most of the payoff.

## Decoupling

The selector returns an **opponent spec / difficulty** (a tier, a stat scale, an opponent id). How
the actual match resolves is the host game's combat. In Slapstick the in-combat "clutch luck"
(HP<30% → clutch dodges/crits) is a *separate* battle mechanic and is **not** part of this skill —
matchmaking only sets the matchup; keep them separate so this stays reusable.

The clean **bridge** between them: the selector also exposes the segment's **luck coefficient**, and
the host combat *reads* it for its own clutch mechanic — e.g. base clutch `0.13`, gated to fire only
under ~30% HP, scaled by the segment's `luck×` (0.85 on boss → 2.0 on mercy). Selection and combat
stay decoupled (matchmaking never touches in-match RNG), but a loss-streak player quietly gets both an
easier opponent *and* more clutch saves. Don't rig the per-hit roll — only bias this bounded,
low-HP-only luck channel.

## Per-game config

1. Pick your target win-rate band (and how it shifts by form).
2. Define the difficulty axis (opponent tier / stat scale).
3. Set the upset cap + the rival revenge cap.
4. Tune with `mm_sim.mjs` until the simulated win-rate sits in the band.

## Rules

- **Select difficulty, don't rig the fight.** Bias the *matchup*, not the in-match RNG — players feel
  rigged combat, they don't feel a slightly easier opponent.
- **Cap the upset + the revenge loop.** Unbounded either way feels random or nags forever.
- **Tune on simulation.** Use `mm_sim.mjs` (and `balance-sim`) to verify the band before shipping.

## Pairs with

`liveops-retention` (the rivals leaderboard surfaces nemeses), `balance-sim` (Monte-Carlo harness +
fixed-seed verification), `gdd-builder` (difficulty curve design), `online-backend` (if you later
move to real-player async challenges).
