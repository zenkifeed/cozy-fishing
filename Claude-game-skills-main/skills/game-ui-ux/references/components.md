# Pillar 3 — Component recipes

The standard casual-game screens, ready to reuse. Lift the markup/CSS from
`style.reference.css` (classes named below) and wire to your data. Don't redesign these from
scratch per game.

## Modal shell

A shared `.ss-card` modal (`position:relative` so overlays anchor inside it) with a header + body +
close. Every depth screen (locker, forge, dungeon, pass, clan) mounts the **same** shell — pass
`{tabs, tab, title}` and it renders a tab strip (hidden when there's one tab). One shell, many
contents → consistent feel + less code.

## Clash-Royale chest row (`.chest-row` / `.chest-slot`)

4 slots on the home surface, **sequential unlock** (CR-style, not parallel timers):

- Data model: only `boxes[0]` (leftmost) has a `readyAt` (counting/ready); the rest are
  `readyAt:null` = **queued**. Opening/arming the left box arms the next.
- 4 states: `ready` (glow + OPEN), `unlocking` (timer + 💎 skip chip), `queued` (`⏳ CHỜ` badge,
  tap → toast), `empty` (dashed → go to shop).
- **Layout: big chest icon, label pinned to the bottom.** The chest glyph is the hero of the cell
  (`.cs-ic` at `2.8rem`, centered); the timer/state badge is a small chip absolutely positioned at
  the bottom (`.cs-badge{bottom:2px}`) so it never shrinks the icon. Scale the icon down (not away) on
  short screens via a height media query. This is the "icon big, info compact" rule made concrete.
- A self-cancelling `_chestTick` runs only while on home with a box unlocking.
- A `.chest-note` warns when the queue is full ("⚠️ 4/4 — winning grants no more chests").

(The box economy/odds live in `lootbox-gacha`; this is just the surface.)

## Equipment paper-doll (`.eq-doll` / `.eq-slot`)

A `84px / 1fr / 84px` grid: hero portrait centered (`.eq-hero-frame` avatar + name + ⚡power), 3
slots down the left, 3 down the right (grouped by slot family). Tap a slot → an in-card overlay
picker (`.slot-pick`) listing items for that slot + "unequip". Item art = `set.<id>`; empty slot =
`slot.<name>` placeholder icon.

- **Worn slot and inventory cell render identically** — a big item icon on a rarity ground, slot-type
  in a corner, `+N` level — so the eye reads one visual language. Don't cram stats/sub-stats into the
  cell; keep the icon big and put full detail + equip/merge/recycle behind a **tap → item popup**.
- Split the screen so the **scrollable inventory always shows ~2–3 full rows** (hero + worn slots on
  top, scrollable kho below); demote the power readout to a thin strip. (See `design-language.md` →
  "Information hierarchy & space economy".)

(The gear stats/sets live in `equipment-gear`.)

## Versus / pre-battle intro screen (`.vsi-plate`)

The "you vs them" screen before a match (a transition/menu screen, not in-battle):

- **Two horizontal plates stacked top (you) / bottom (opponent)** — not two full-body figures
  overlapping in the center. Each plate is a row: portrait on one side, name + archetype/loadout
  beside it, so it reads "who fights who" instantly and nothing overlaps.
- **Crop to the upper body** so faces dominate: `.vsi-art{ aspect-ratio:3/2; object-fit:cover;
  object-position:center top }` shows head+chest, not a tiny full figure. (See `design-language.md` →
  "Avatars & portraits".)
- **Composition lesson (any overlapping HUD):** when head-to-head chips/cards overlap, gather them
  into **one** rounded panel and use **`margin` (not padding)** on it to reserve space for the
  floating corner controls (🔊/⚙️), so nothing collides. (In-battle camera/VFX stay out of scope —
  `gamefeel-juice`.)

## Juicy shared reward reveal (`.reward` / `.reward-panel` / `.reward-row`)

**One reveal for every reward source** — lootbox, IAP, quest, login, pass all call it. Shows the
items with rarity frames, currencies, and any permanent-stat drops, with a satisfying pop/stagger.
Building per-source reveals is the anti-pattern; funnel them all here. The IAP "purchase success —
here's what you got" screen is this same component.

- **Route EVERY purchase through one `IAP.onGrant(product, grant, extra)` hook** → this reveal, so a
  buy always gets a visible payoff (no silent credit). The single hook handles both paths: web/sim
  grants **instantly**; native grants **after** the store confirms (a "pending" gap) — the hook fires
  on confirmation either way, then refreshes all currency/UI surfaces. One entry point = every
  purchase feels the same and nothing is missed.

## FTUE coach-marks / spotlight (`.coach-bubble` / `.coach-glow`)

> This is the *component styling*. The full onboarding **system** — welcome card, forced play-gate,
> first-session hand-holding, persistent-state tutorials, rookie quests, migration + analytics — lives
> in the **`tutorial-for-game`** skill (which bundles the coach-mark/force-gate runtime). Use that for
> the logic; use this for how the bubble looks in the design system.

Force a first-time tutorial with a spotlight bubble:

- `spotlight(targetSelector)` → a `.coach-bubble` (tail auto-flips above/below) + a `.coach-glow`
  pulse on the target; repositions on resize.
- Drive the next step from persistent state (`ftue.step:'go'→'done'`) + the current screen, so it
  survives reloads and advances only on the real action (e.g. the player actually taps the upgrade).
- **One state machine per tutorial, set by the engine at the trigger moment.** The engine flips
  `ftue.<tut>: null→'go'` when the thing first becomes relevant (e.g. the player's *first* chest is
  granted) and `'go'→'done'` when they do the action (open it). The UI re-checks every render and
  spotlights while `'go'` + on the right screen. Migrate the flag defensively on load so existing
  saves don't re-trigger.
- **Key each spotlight (`opts.key`) so concurrent tutorials don't fight.** Re-targeting the *same*
  key repositions without flicker; a `clearSpotIfKey('boxtut')` lets the box tutorial and the upgrade
  tutorial coexist without trashing each other's glow.
- **Add the reveal class directly, not via `requestAnimationFrame`** — rAF is throttled in the
  background and the mark won't show.

## Splash + event banners + bundle cards

- **Splash** (`#splash`): art bg + title band + dots; fades on `Assets.whenReady` or a timeout, with
  a CSS-only failsafe animation that hides it even if JS errors. (Splash art is opaque — don't cut
  it out; reference `.jpg`.)
- **Event banners** (`.ev-banners` / `.ev-banner`): tappable promo banners (art + title), fail-safe
  hidden if art missing.
- **Bundle cards** (`.bundle-card`): offer art + tag ribbon (MỚI/HỜI NHẤT) + loot chips (`.bundle-chip`
  pills) + a buy button that distinguishes cash (`.btn-buy.cash`, $) vs gem (`.btn-buy.gem`, 💎).

(Offers/segmentation logic = `web-game-foundation` monetization; this is the surface.)

## Reuse checklist

1. Copy the component CSS blocks from `style.reference.css`, re-skin to your accents.
2. Wire each to your data (boxes, gear, rewards, offers).
3. Keep the **single reward reveal** and the **modal shell** invariants — they're what keep a new
   game's UI coherent and small.
