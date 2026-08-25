---
name: replayability-modes
description: >-
  Add depth, variety, and replay value to a game that already has a solid core loop — WITHOUT adding
  more buttons — by varying the RULES of a match and chaining matches into runs. Bundles five systems
  proven on Slapstick: a MUTATOR / AFFIX library (rules that hook mechanics, not flat buffs; stack
  1–3, symmetric for ranked / asymmetric for PvE), a ROGUELITE RUN (chained fights + carry-over +
  pick-1-of-3 "boon" between fights → an emergent build), DRAFT / BAN at high rank, multi-phase BOSS
  mechanics (a phase that DEMANDS a specific skill), and LOADOUT / skill-swap (choose N from a pool,
  one new decision axis per mastery milestone). The insight: the cheapest, biggest lever for variety
  is the match's VARIABLES, reusing the existing engine. USE whenever adding game modifiers / mutators
  / affixes / fun modes, a roguelite run / gauntlet / boon-draft, run-based or seasonal replayability,
  draft-and-ban, multi-phase bosses, or a loadout / skill-swap — or when good combat "feels samey /
  has no reason to come back". Pairs with liveops-retention (season + weekly apply these affixes),
  balance-sim (per-affix sweep + run sim), gdd-builder (depth invariants), matchmaking (draft gates by
  rank). Do NOT use for the core combat engine, the daily-quest/login hooks (liveops-retention), or
  the FTUE that teaches the loop (tutorial-for-game).
---

# Replayability Modes — depth & variety from the match's variables

A game can have great combat and still feel *samey* — because every match runs the **same rules**,
so replay value collapses into grinding numbers. The fix is not "add more buttons" (that raises the
floor for new players and bloats the engine). The fix is to vary the **variables of the match** and
wrap matches into **runs** — almost entirely by **reusing the engine you already have**.

> **The one insight (internalize this):** depth/variety/replay come from *what changes about a
> match*, not from *what the player has to learn to operate*. The player still taps the same 3
> skills; only the **context** changes. This keeps the game **easy to absorb** while making it
> **deep, varied, and replayable**. (Slapstick: one library of ~6–16 affixes × stack 1–3 = hundreds
> of distinct "match flavors" from one combat engine.)

## The five systems (and why they compound)

| System | What it adds | Cost |
|---|---|---|
| **1. Mutator / affix library** | per-match rule modifiers that hook mechanics | low — engine already has the hooks; **the foundation** |
| **2. Roguelite run** | chained fights + carry-over + pick-a-boon → emergent build | medium — reuses wave/survival infra + the affix lib |
| **3. Draft / Ban** | pick-3-choose-1 before a match at high rank | low — only swaps the player's pick |
| **4. Boss phases** | a phase that *requires* a specific skill (puzzle) | low — an asymmetric PvE-only mutator |
| **5. Loadout / skill-swap** | choose N skills from a pool, unlocked by mastery | medium — one new decision axis |

**Build #1 first.** The affix library is the foundation — once it exists, *seasonal rules* and the
*weekly gauntlet* (`liveops-retention`) and the *roguelite run* all reuse the same library almost for
free. Prioritize by impact × effort; don't ship all five to a new player at once (see invariants).

## 1. Mutator / affix library — the foundation

Generalize any one-off "fun mode" into a **library of affixes**. Each affix is a **rule that hooks a
mechanic** — never a flat `+damage`. A match merges 1–3 active affixes.

Bundled: **`modifiers.example.json`** — the affix schema. An affix is:

```jsonc
{ "id": "bleed_arena", "name": "Spike Floor", "icon": "🩸",
  "tag": "dot", "weight": 2,
  "rule": { "onHit": { "addBleed": 1 } },          // hooks a mechanic, not a number
  "blurb": "Every hit adds 1 Bleed — fast, vicious matches." }
```

- **Engine hook:** a generic `applyMod(side, hook, ctx)` reads `rule` keyed by hook names
  (`onHit`, `everyTurn`, `afterTurn`, `startShield`, `rageGainMult`, `shiftPerfectWindow`…). Wrap
  every hook in `if (side.mods && side.mods.X)` so **no mod = byte-identical old behavior** (this is
  what keeps it provably isolated from core balance).
- **Tags** (`chaos` / `dot` / `tempo` / `tank` / `cosmetic`) drive selection and balance. A
  `cosmetic` affix only touches the render/scene layer (e.g. floaty KO ragdoll) → **balance-safe by
  construction**.
- **Stacking:** ranked = **0–1 symmetric** affix (the "season rule"); run/event = **2–3**. More
  stack = more chaos, reserved for opt-in modes.
- **Premium read:** every affix shows an **in-match banner** (icon + one-line blurb) and may retint
  the arena/lights, so the player *sees* that this match is different.

### Balance rule for affixes (non-negotiable)
- **Symmetric (applied to BOTH sides) → ranked-safe.** It can't skew win-rate by construction.
- **Asymmetric** (`enemyHpMult`, boss shields) → **PvE only** (run / tower / boss / survival).
- Validate each symmetric affix with the **per-affix sim sweep** in `balance-sim`: roster spread
  must stay within band (Slapstick gates ≤ 12 pts) and same-skill win-rate ~50%. Slapstick's 4
  shipped affixes produce **4 distinct match tempos (9.8 → 13.1 avg turns) at 49–51% win-rate** —
  proof the lever works *and* stays fair.

## 2. Roguelite run — the replay flagship

A "run" = **a chain of N fights** (Slapstick: 4) with **carry-over state**, and **between fights the
player picks 1 of 3 boons** that accumulate into an emergent build. Lose = run over; leaderboard by
**how far you got**.

- **Reuse infra:** build it on your existing **wave/survival** loop (modal, revive-by-ad, global
  board) + the **affix library** (one random "floor mutator" per run for between-run variety).
- **Distinguish it from survival deliberately.** Slapstick: survival = *no heal between waves*
  (endurance/twitch); run = *full HP each fight* (build/tactics). Difficulty comes from **enemy
  scaling** (+~6% HP/fight) + a **tanky boss** (×1.25) at the end — you must **out-scale via boons**,
  not survive attrition. Two clearly different modes, not one reskinned.
- **Boons hook EXISTING per-side fields** — lifesteal, crit rate, crit dmg, double-hit, execute,
  rage-gain, shield, stamina. So a boon needs **no new engine hooks and is never flat damage**.
  Boons match hero kits/combos so the build feels intentional.
- **Economy:** boons **live only inside the run** → they never touch the permanent power budget, so
  they can't power-creep the meta. Reward by tier reached (currency + milestone gems); **never sell
  boons for premium currency** (that would let players buy out of the skill challenge — "the skill
  shell must not drop"). Run `audit_economy` so each new currency has a source.
- **Validate with a dedicated run sim** (`balance-sim` → a `*_run_sim.mjs` mirroring the PvP sim):
  report full-clear % by player skill tier. Slapstick tuned to ~10–14% clear, **every run rewarded**.

## 3. Draft / Ban — skill ceiling without bothering newbies

At high rank only (Slapstick: Master+), before a match the player **drafts 3, picks 1** hero/loadout.
Raises the skill ceiling and team-comp diversity **at the top** while never adding a choice mass
players have to make. It only changes the **player's own** pick — fully isolated from core resolution.

## 4. Boss phases — turn a punching bag into a puzzle

A PvE boss enters with a **gimmick that demands a specific skill**, instead of just more HP:

- **Armor/shield phase** → only Armor-Break / a PERFECT-pierce chips it (rewards a specific play).
- **Rage phase** → a short burst window opens (rewards timing).
- **Summon phase** → adds to clear first.

This is an **asymmetric (enemy-only) mutator → PvE only**. It makes PvE *readable and tactical*
(and clip-worthy) rather than a damage race.

## 5. Loadout / skill-swap — one decision axis per milestone

Give each hero a **pool of 5–6 valid skills**; the player picks **N** (Slapstick: 3) to bring. Unlock
the slots via **mastery** so each milestone opens **exactly one new decision axis** (see invariants).
This creates build diversity (same hero, many lines) **while preserving the hero's silhouette /
identity** — don't let a swap make a hero unrecognizable. Production note: hand-tune each hero's pool
and sim each option; auto-picking "best" flattens the meta.

## The depth invariants (these are what keep it from breaking the game)

These belong in the GDD (`gdd-builder`) and are checked by `balance-sim`. Violating one is how
"more depth" silently becomes "worse game":

1. **Never add flat power — always hook a mechanic.** Affixes/boons/mastery perks modify *how a
   mechanic behaves*, not a raw stat. Flat `+damage` is the lazy path that power-creeps and erases
   identity.
2. **One new decision axis per milestone.** Don't unlock loadout + mastery perk + a new mode in the
   same step. Each milestone introduces exactly one thing to decide. Mass users drown otherwise.
3. **The skill shell must not drop.** Under any affix + any stat gap, a better-handed player can
   still flip the match (Slapstick KPI: 10–15% upset). If a modifier makes outcomes purely
   deterministic, it's broken — PERFECT/timing must always matter.
4. **New systems stay isolated from core combat.** Gate every hook on `if (mods)`; prove the base
   PvP win-rate is **unchanged** after the feature ships (Slapstick: 50.1% / 50.0% before and after
   all five systems). A new mode must not be able to move the core balance.
5. **Symmetric → ranked, asymmetric → PvE.** The only structurally fair way to add ranked variety.
6. **Numbers are placeholders.** Structural integrity (audit green + sim isolated) ≠ tuned fun. Say
   so; require playtest + the sim sweep before calling balance done.

## Validation (wire into `balance-sim`)

- **Per-affix sweep:** run each symmetric affix × the roster; gate spread ≤ band, win-rate ~50%.
- **Run sim:** a separate deterministic sim for the roguelite loop (clear % by skill tier; boss-phase
  beat rate).
- **Isolation proof:** assert base PvP win-rate is identical with the feature off → on.
- **Economy audit:** every run/event currency has a source (`gdd-builder`'s audit gate).

## Pairs with

`liveops-retention` (a **Season** applies one signature symmetric affix to ranked all season; a
**Weekly Gauntlet** = a fixed weekly seed + 2–3 affixes so everyone plays identical conditions → a
pure-skill, shareable leaderboard — both reuse this affix library deterministically), `balance-sim`
(the per-affix sweep, the run sim, the isolation proof), `gdd-builder` (the depth invariants + the
economy audit), `matchmaking` (draft gates by rank/form), `social-viral` (run "death recap" + weekly
gauntlet are highly shareable). The combat engine these modifiers hook into is the **source game's**
and is deliberately not bundled — these are the variety/replay layers on top of any engine that
exposes per-side mechanic hooks.
