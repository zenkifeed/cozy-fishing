---
name: liveops-retention
description: >-
  Retention & liveops primitives for any game, all deterministic-by-date so they're consistent
  without a server: daily quests, a 7-day login-reward streak, win/best streaks, a rivals
  leaderboard that's fixed for the day (so "overtaking" is real), and a feature-unlock curve that
  reveals systems as the player progresses (onboarding → mid "open the depth" → late collection).
  Everything is seeded by the calendar day (dayKey + seededRand) so quests/rivals are stable per day
  and need no backend. USE whenever adding daily quests/missions, login rewards / daily check-in,
  streaks, a rotating rivals/leaderboard that resets daily, FOMO/daily content, or a progressive
  feature-unlock / onboarding curve. Bundles liveops.json + progression.json. Pairs with
  game-ui-ux (events screen + side-rail badges), online-backend (real global leaderboards), and
  web-game-foundation (offline catch-up). Do NOT use for the IAP/offer segmentation (that's
  web-game-foundation monetization) or battle-pass tracks alone.
---

# Liveops & Retention

The day-to-day hooks that bring players back, built on a single trick: **deterministic-by-date**
generation. Seed everything by the calendar day, and quests/rivals/rewards are stable for the day on
every device with **no server**. Distilled from Slapstick's social/liveops layer.

## Interview first (AskUserQuestion)

Before building, ask with `AskUserQuestion`:
- **Primitives** (multiSelect) — `Daily quests` · `Login rewards` · `Win/best streaks` ·
  `Rivals leaderboard`
- **Feature-unlock curve** (single) — `Yes (gate systems by progress)` · `No (all open)`
- **Backend** (single) — `Serverless (deterministic-by-date)` · `Online (real boards via online-backend)`

Use the answers to pick which primitives to wire, whether to add the `FEATURE_UNLOCKS` curve, and
whether rivals are local-seeded or server-backed.

## Bundled

- `scripts/liveops.json` — the liveops content (quest pool, login ladder, fun modes, rival names).
- `scripts/progression.json` — the unlock-curve reference (onboarding/mid/late triangle).

## The deterministic-by-date core

```js
dayKey()                 // a stable key for "today" (local date)
seededRand(seed)         // deterministic PRNG
dailyQuestsFor(dayKey)   // today's quests — same on every device, all day
funModeFor(dayKey)       // today's rotating modifier
```

Because the seed is the day, you get rotating daily content + a rivals board that's **fixed within
the day** (so climbing it is a real, stable achievement) without any backend. At local midnight it
rolls over.

## The primitives

- **Daily quests** — N quests/day from a pool; each has a condition checked against run stats
  (`perfectDodges`, `crits`, `maxCombo`, wins…) and a reward. `claimQuest(id)`. The *conditions*
  reference your game's stat names — that's the only per-game coupling; keep them as a small adapter.
- **Login rewards** — a 7-day ladder with a streak counter (`loginInfo`, claim, streak break/reset).
- **Streaks** — `winStreak` / `bestStreak`, surfaced for brag + quests.
- **Rivals leaderboard** — a board seeded for the day from `RIVAL_NAMES` + the player; overtaking is
  real because the rivals don't move within the day. (Swap to real players with `online-backend`.)
- **Feature-unlock curve** — `FEATURE_UNLOCKS` (key → at-match) + `phaseForMatches()` +
  `featureUnlocked(key)`: reveal shop/equipment/dungeon/clan… on a curve (onboarding → mid → late).
  Some gates are event-based (e.g. unlock the upgrade screen on first loss). This drives the
  nav-locking in `game-ui-ux`.
- **Unlock celebration** — an unlock is a retention beat, so *show it*, don't flip a flag silently.
  The pattern (a small state machine on top of the curve):
  - **Detect & queue.** `pendingUnlocks()` returns features that crossed their threshold but haven't
    been announced; the engine enqueues them rather than interrupting whatever's on screen.
  - **Fire on the next Home visit, one at a time.** Flush the queue only on Home and only when no
    other popup is open (reward reveal, equipment modal…) — never mid-match, never stacked. Each note:
    icon burst + "🔓 X unlocked" + **"open it now"** (jumps straight to the feature) + "later".
  - **Commit after it shows.** Play the fanfare and refresh the nav (drop the `🔒` badge) only *after*
    the popup actually displayed, then `markUnlockSeen(key)` so it never re-fires.
  - **Migrate veterans.** On first load of this version, backfill every already-unlocked feature as
    already-seen, or existing players get a retroactive flood of "unlocked!" popups. (The
    visual/component lives in `game-ui-ux`; the queue + seen-state lives here.)
- **Season rule** — one signature **symmetric affix** (from `replayability-modes`) applied to all
  ranked matches for the season; rotate per `season` period so the meta gets a new "flavor" with no
  code change. Pick it deterministically from the period key, same as daily content.
- **Weekly gauntlet** — a **fixed weekly seed + 2–3 affixes** so *everyone plays identical
  conditions* → a pure-skill, highly shareable leaderboard. Reuses the roguelite-run loop
  (`replayability-modes`) + the seeded-by-calendar trick (here the seed is the ISO week, not the day).
- **Hero mastery** — a per-hero grind track: playing a hero earns mastery levels that pay out
  **currency / shards / cosmetics** (a collection chase to try the whole roster) — **never raw stat
  buffs** (that power-creeps and breaks balance). If a mastery perk must touch power, it hooks a
  *mechanic* with a hard cap, never flat damage. Mastery is also the natural gate for unlocking
  loadout slots (`replayability-modes`).

## Per-game config

1. Author the quest pool + reward table; write the small adapter mapping quest conditions to your
   run stats.
2. Set the login ladder (7-day rewards).
3. Pick rival names + the board size.
4. Define `FEATURE_UNLOCKS` (which systems unlock when) for your onboarding curve.

## UI

An "Events" screen (quests + login + pass card) + a home **side-rail** that only appears when there's
something to claim (`login.pending || questsDoneUnclaimed`). See `game-ui-ux` → `navigation-flow.md`
(unlock curve) + `components.md`.

## Rules

- **Seed by the day, not by wall-clock.** Same day → same content on every device; this is what makes
  it serverless and fair.
- **Conditions are an adapter.** The only game-specific part is mapping quest conditions to your run
  stats — keep it isolated so the primitives stay reusable.
- **Offline catch-up:** combine with `web-game-foundation`'s offline catch-up so a returning player
  sees the right day's content + streak.

## Pairs with

`game-ui-ux` (events screen + side-rail + nav locks + the unlock celebration),
`replayability-modes` (the affix library the Season rule + Weekly gauntlet apply; the run loop the
gauntlet reuses), `online-backend` (swap the local rivals board for a real global leaderboard),
`web-game-foundation` (offline catch-up), `gdd-builder` (reward economy).
