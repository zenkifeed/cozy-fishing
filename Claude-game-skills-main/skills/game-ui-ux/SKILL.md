---
name: game-ui-ux
description: >-
  The UI/UX design system and interaction-pattern library for casual/mobile games — a flat-comic
  "Supercell look" (Brawl Stars / Clash Royale) visual language plus the reusable screen, navigation,
  and juice patterns proven on Slapstick. Covers design tokens (chunky sticker-shadow palette,
  rarity frames, an SVG-path icon set), screen + navigation architecture (center-action 5-tab bar,
  feature-gated locks, unlock-curve home, badge side-rail), and component recipes (modal shell,
  Clash-Royale chest row, equipment paper-doll, juicy shared reward-reveal, FTUE coach-marks/
  spotlight, splash + event banners + bundle cards). USE whenever building or restyling a game's
  UI/HUD/menus, designing screen flow or navigation, adding a reward reveal / first-time-user
  tutorial / shop or inventory screen, or establishing a cohesive casual-game art direction in CSS.
  Pairs with web-game-foundation (the shell) and the feature skills (which render into these
  patterns). Do NOT use for in-battle camera/VFX/gamefeel (that's combat-specific and excluded), or
  for game-design docs (gdd-builder).
---

# Game UI/UX System

A reusable **look + feel + interaction** kit for casual/mobile games, distilled from Slapstick. It
gives a new game a cohesive, juicy, Supercell-style UI without reinventing the visual language or
the standard casual-game screens. It is **CSS + pattern recipes**, not a single file to copy — lift
the tokens and component patterns, re-theme, and wire to your data.

Two bundled references are the ground truth to lift from:
- `references/style.reference.css` — the real Slapstick stylesheet: design tokens + every component
  class. Copy tokens and component blocks; re-skin colors per game.
- `references/design-bible.reference.html` — the design bible (north star, art direction, pillars).

## Interview first (AskUserQuestion)

Before theming, ask with `AskUserQuestion` (skip what the GDD/brand already fixes):
- **Art direction** (single) — `Flat-comic (Supercell look)` · `Custom brand` · `Minimal / clean`
- **Orientation** (single) — `Portrait (mobile)` · `Landscape` · `Desktop`
- **Component patterns** (multiSelect) — `Nav bar` · `Chest row` · `Paper-doll` · `Reward reveal /
  FTUE`

Use the answers to pick the accent palette + which component recipes to build. The mandatory
requirements gate below applies **regardless** of the answers.

## ⛔ START HERE — the mandatory gate

Before anything else, read **`references/requirements.md`** — the **non-negotiable** baseline every
game UI must meet: the required screens (splash, **main menu**, settings, reward reveal, FTUE,
loading/error…), the required folder structure, the mandatory bouncy-feel/easing floor, UX hygiene
(safe-area, ≥44px, mute/reduced-motion), and the acceptance checklist. A UI is **not done** until
that gate passes. For the *depth* of feel beyond the floor, apply the **`gamefeel-juice`** skill.

## The three pillars (each has a reference doc)

| Pillar | What | Reference |
|---|---|---|
| **Design language** | tokens (palette, sticker-shadow, type), flat-comic art direction, rarity frames, SVG-path icon set | `references/design-language.md` |
| **Navigation & flow** | center-action 5-tab bar, feature-gated locks, unlock-curve home, badge side-rail, screen model | `references/navigation-flow.md` |
| **Component recipes** | modal shell, CR chest row, paper-doll, reward reveal, coach-marks/FTUE, splash/event/bundle | `references/components.md` |

## The design tokens (the look in one block)

```css
:root{
  --ink:#16060b; --maroon:#3a0c1c;          /* near-black outline + deep bg */
  --slap:#ff3b30; --pow:#ffcb1f;            /* primary red + gold accent */
  --blush:#ff7a9c; --mint:#7cff9b; --cream:#fff3e2;
  --shadow:0 5px 0 var(--ink);              /* the signature: hard offset "sticker" shadow */
  --shadow-lg:0 7px 0 var(--ink);
}
```

The **hard offset shadow** (`0 5px 0 ink`, no blur) on cards/buttons is what reads as "comic sticker"
rather than flat web. Combined with the 1–2 tone flat fills + heavy ink outline = the Brawl
Stars/Clash Royale family. Re-skin a new game by changing the 5 accent colors and keeping the
shadow/outline system.

## How to apply it

1. **Lift the tokens** from `style.reference.css` `:root`, re-pick the 5 accents for the new game's
   brand, keep `--shadow`/`--ink` outline system.
2. **Adopt the screen model + nav** from `navigation-flow.md`: one `showScreen()` switch, a 5-tab
   bottom bar with the primary action centered, feature-gated locks driven by an unlock curve.
3. **Reuse the component recipes** from `components.md` for the standard casual-game screens —
   don't redesign the chest row / reward reveal / paper-doll / coach-marks from scratch.
4. **Keep art direction coherent**: icons are drawn as inline **SVG `<path>`** by default (the
   baseline icon set — see `design-language.md`); every generated asset (via `art-gen-2d`) and every
   icon must read as the same flat-comic family.

## Rules (learned the hard way on Slapstick)

- **One reward reveal for every source.** Lootbox, IAP, quest, login, pass — all funnel into the
  same juicy reveal component. Don't build per-source reveals; it fragments the feel and the code.
- **Icon big, info compact — kill dead space.** Each cell has ONE hero element drawn large (the
  chest/item/hero icon); labels are small chips pinned to a corner/bottom; rarity/state is carried by
  frame color. Empty middle in a panel means the content isn't big enough. Detail goes behind a tap,
  not crammed into the cell. (See `references/design-language.md` → "Information hierarchy".)
- **Size primary actions for a big thumb, not a stylus.** 44px is the floor; the action the player
  taps every loop is the biggest, lowest (thumb-zone) element on the screen — nav ~60px, a dominant
  CTA. Don't ship a row of tiny buttons just because they fit.
- **Nothing happens silently.** Every tap fires feedback (visual+audio+haptic — see `gamefeel-juice`)
  and every reward is *revealed* (`+N` / chip / the reveal), never credited in the background. When
  monetization is on, a value-by-ad path (×2, free skip, daily gem) and an offer stay reachable from
  the core loop, always fail-safe.
- **Never dead-end a refused player — say how much short AND where to earn it.** When the player
  can't afford something, don't just disable the button. Show a "not enough X" popup that states the
  shortfall (have / need / missing), lists where that currency comes from, and gives a **button that
  routes straight there** (Shop, Dungeon…). It turns a rejection into a guided next step (and a clean
  soft-monetization funnel).
- **Empty states are actionable.** An empty inventory/roster/box list shows a CTA routing to where to
  *get* the thing ("🛒 Shop"), not a dead "Nothing here." An empty middle in any panel is a prompt,
  not a void.
- **Celebrate unlocks on Home, one at a time, queued.** When a feature unlocks, queue a reveal that
  fires on the next Home visit (not mid-match, not over another popup): icon burst + "🔓 X unlocked" +
  a "go there now" button, then refresh nav to drop the lock badge. Backfill existing saves as
  already-seen so veterans aren't flooded. (Logic lives in `liveops-retention`'s unlock curve.)
- **Migrate emoji → real icons via a lookup, and bump the SW cache with it.** Replace inline emoji
  with your PNG/SVG icon set through an `EMOJI→icon` map (one call over content), and **bump the
  service-worker cache version in the same change** (see `web-game-foundation`) or players keep seeing
  the old emoji/layout from cache.
- **Stack and cap toasts.** One bottom toast container, flex-column, **max ~3 visible** so a burst of
  events can't bury the screen; hard sticker-shadow for legibility over busy backgrounds.
- **Ship a dev/cheat menu behind a version badge — gated, silent, battle-blocked.** You need
  god-mode tooling to test and to film, but it must never be reachable by a player or a store
  reviewer. The pattern that works:
  - **A version badge is the door.** Show a small, muted build-version chip on screen (also genuinely
    useful: bug reports and reviewers can name the exact build). **Tap it ~7× within ~1.5s** to open
    the dev menu. This replaced an older *hidden topbar tap target*, which both leaked (discoverable)
    and misfired (accidental triggers) — a deliberate, counted gesture on a visible-but-boring element
    is better than an invisible hotspot.
  - **The taps are silent.** No sound / haptic / toast / progress counter on the way to 7 — any
    feedback turns it into a discoverable easter egg for players and reviewers. It should look inert
    until it opens.
  - **What's inside:** unlock-all, show-all-offers (also needed for IAP store review — see
    `web-game-foundation`), grant gems/coins, wipe save, and a **clean-UI / "cinematic" toggle** that
    hides all HUD for capture (the badge itself goes invisible but stays tappable so you can restore).
  - **Block entry during a match/result.** A mid-combat unlock or grant can corrupt engine state —
    only allow the menu from safe screens (home/meta), never in battle.
- **Gate by unlock curve, not by dumping everything.** Hide/lock features the player hasn't reached
  (`🔒N`), reveal on a curve. A clean early home converts; a wall of buttons doesn't.
- **Flat-comic, not airbrush.** Art prompts must say "1–2 tone steps, NO soft gradients/rim
  light/glow, heavy ink outline" — "soft gradients/glossy/rim" silently drifts art to RPG airbrush.
- **`rAF` is throttled when the tab/preview is backgrounded.** For UI state toggles (showing a
  banner, a coach-mark), add the `.show` class directly — don't wrap reveals in
  `requestAnimationFrame` or they won't fire in the background.
- **Modules cache hard in dev.** After editing UI JS/CSS, serve with the no-cache dev server
  (`web-game-foundation`) and force-reload; node tools are the reliable source of truth for logic.
- **Battle visuals are out of scope.** In-battle camera/hit-stop/VFX/3D gamefeel are combat-specific
  and deliberately excluded here.

## Pairs with

`web-game-foundation` (renders these patterns into the shell + splash), `art-gen-2d` (generates art
in this style), and every feature skill (`lootbox-gacha`, `equipment-gear`, `hero-roster`,
`liveops-retention`, `social-viral`) which renders into the component recipes here.
