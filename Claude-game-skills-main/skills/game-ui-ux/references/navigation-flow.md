# Pillar 2 — Navigation & flow

The screen model + the center-action tab bar + feature-gating by an unlock curve. This is the
casual-game IA that keeps the early game clean and reveals depth on a curve.

## Screen model

- One `showScreen(name)` switch toggles top-level screens (home, shop, equipment, upgrade, clan…).
  Each screen is a container div; `showScreen` shows one, hides the rest, and runs that screen's
  render. Keep per-screen tick timers self-cancelling (start on enter, clear on leave) so a
  background screen never keeps animating.
- Render is pull-based: each screen reads engine state on show; nothing pushes into a hidden screen.

## The 5-tab bar (primary action centered)

`_navItems = [ Shop · Equipment(🔒) · BATTLE(center) · Upgrade · Clan(🔒) ]`

- The **primary action sits in the middle** (`.nav-battle`, enlarged) — the thing you want players
  tapping is dead center, not buried.
- Locked tabs show `🔒N` (`.nav-lock`) until unlocked; tapping a locked tab toasts the unlock
  condition instead of switching.
- `renderNav()` refreshes lock state + badges; nav glyphs use the flat icon set.

## Feature-gating by unlock curve

Drive what's visible/locked from a single `FEATURE_UNLOCKS` table + a `phaseForMatches()` /
`featureUnlocked(key)` helper (see `liveops-retention`, which owns the curve):

```
FEATURE_UNLOCKS = { shop:5, equipment:16, dungeon:16, survival:5, challenge:10, roster:25, clan:20, forge:30 }
```

- **Onboarding (early):** pure core loop, almost everything hidden.
- **Mid:** "open equipment" moment — the depth systems unlock together.
- **Late:** collection + prestige.
- Some features are **event-gated** rather than match-count-gated (e.g. unlock the upgrade screen on
  the player's *first loss*, then force a one-time tutorial) — keep the gate condition in data, not
  scattered in UI.

## Home: clean, not a button wall

- No giant mode grid. `.play-row` = the big CHƠI/PLAY button + a small `.play-side` (≤2 contextual
  buttons that appear only when unlocked, e.g. "Modes" sheet, "Prestige").
- `.side-rail` = a vertical icon stack (events, quests) that **only appears when there's something to
  claim** (`login.pending || passClaimable || questsDoneUnclaimed`) and hides when empty.
- Extra modes live in a bottom-sheet (`_openModeSheet`) listing only unlocked modes — not on the
  home surface.

## Loss/again flow (retention hook)

On a loss, the result screen shows **"get stronger" CTAs** pointing only at unlocked systems
(upgrade / shop / roster). The first loss can unlock + spotlight the upgrade screen. This turns the
fail state into a progression on-ramp instead of a dead end.

## Re-using for a new game

1. Define your `FEATURE_UNLOCKS` curve + the 5 nav tabs (center = your core action).
2. Keep the lock/toast pattern + badge side-rail.
3. Keep the home minimal: one primary action + contextual side buttons + a modes sheet.
