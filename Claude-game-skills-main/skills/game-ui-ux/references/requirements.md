# MANDATORY requirements — the UI/UX gate (definition of done)

These are **non-negotiable**. A game UI is not "done" until every box here is checked. Treat this as
a gate, not a wishlist. (For the *depth* of feel — shake, hit-stop, particles — apply the
`gamefeel-juice` skill; this doc sets the floor and the structure.)

---

## 1. Required screens (all must exist)

| Screen | Must have |
|---|---|
| **Boot / splash** | art + title; fades on assets-ready OR a timeout; **CSS-only failsafe** that hides it even if JS throws. Never a blank white frame. |
| **Main menu / home** | the hub. Primary action **centered & dominant**; clean (no button wall — gate depth by unlock curve). Entry point to everything. |
| **Core gameplay** | the loop itself. |
| **Result / end** | win/lose summary + rewards + a clear next action (retry / home / "get stronger" CTAs on loss). No dead end. |
| **Reward reveal** | ONE shared juicy reveal for every source (lootbox/IAP/quest/login/pass). |
| **Shop / store** | currencies, bundles, remove-ads, restore purchases. |
| **Settings** | sound / music / **haptic** toggles (persisted), language, credits, privacy policy, restore purchases, version. |
| **Loading / busy** | any wait > ~300ms shows feedback (spinner/skeleton). Never freeze on a static frame. |
| **Pause** | if the game can be interrupted. |
| **FTUE / first-run** | a forced first-time tutorial (coach-marks) for the core action. |
| **Offline / error** | fail-safe: icons are inline **SVG path** (no asset load); missing art → SVG/procedural; no network → local fallback; nothing blocks play. |

## 2. Required folder structure — Feature-Sliced Design

Structure the project as FSD slices so it stays maintainable and each feature is isolated (apply the
**`fsd-game-architecture`** skill for the full layout + import rules):

```
src/
  app/        # boot, rAF loop, wiring, save/offline, global style tokens
  pages/      # one folder per screen (home, shop, equipment, battle, result, roster…)
  widgets/    # composite UI blocks (nav-bar, chest-row, paper-doll, reward-reveal, side-rail)
  features/   # one slice per feature (stat-upgrade, open-lootbox, daily-quest, share, matchmaking…)
  entities/   # business nouns + state (hero, item, box, currency, clan, rival…)
  shared/     # infra only: lib/ ui/ audio/ assets/ api/ config(data.js tunables)
  index.html  # <script type="module"> entry
assets/, sw.js, manifest.webmanifest   # PWA (web-game-foundation)
```

Rules: **import downward only** (`app→pages→widgets→features→entities→shared`); **no feature imports
another feature**; each slice exposes a **public API** (`index.js`); **state never lives in UI**;
**tunables only in `shared/config`**; every screen is pull-render. This is mandatory — it's what keeps
the game tunable, lets feature skills plug in as slices, and makes "remove feature X" = delete one
`features/*` slice.

## 3. Mandatory feel baseline ("nảy nảy" / bouncy)

Every game ships with **at least** this much juice (more = `gamefeel-juice`):

- **No linear easing. Ever.** Default tokens (put in `:root`, use everywhere):
  ```css
  --ease-pop:cubic-bezier(.34,1.56,.64,1);   /* back-out overshoot — appears, rewards, pop-in */
  --ease-out:cubic-bezier(.22,1,.36,1);      /* settle — screen transitions, slides */
  --ease-snap:cubic-bezier(.5,0,.1,1);       /* quick in-out — toggles */
  ```
- **Press feedback on every interactive element:** scale `0.94` on `:active`, spring back with
  `--ease-pop`. Buttons "lift" off their sticker-shadow on press.
- **Appear with overshoot:** new cards/panels/rewards animate `scale .8→1` + fade with `--ease-pop`,
  not an instant cut.
- **Numbers tween, never snap:** currency/score counters roll up; a stat change does a small scale
  punch. Show floating `+N` on gains.
- **Every meaningful tap fires feedback on 3 channels:** visual (the press), **audio** (a blip via
  `procedural-audio`), **haptic** (Taptic via `@capacitor/haptics`, `navigator.vibrate` fallback).
- **Screen transitions** for major nav (slide/fade with `--ease-out`) — never instant for top-level
  screen changes.
- **Idle life:** the primary CTA "breathes" (subtle scale pulse) so the screen is never dead.
- **Performance:** animate **only `transform` + `opacity`** (60fps; no animating layout props).
- **Honor `prefers-reduced-motion`:** scale all motion down (~×0.4–0.5), never remove feedback
  entirely.

## 4. Mandatory UX hygiene

- **Tap targets: 44×44px is the floor, not the target.** Primary & frequent actions are sized for a
  large adult thumb (think European/US hands, not a stylus). On Slapstick: base `.btn` is
  `padding:14px 22px`, the bottom **nav is `min-height:60px`**, the primary CTA (`.btn-play` /
  `.action-btn`) is `padding:18–22px` and dominant. Rule of thumb: the action the player taps every
  loop should be the biggest, lowest-on-screen (thumb-zone) element on the screen. Don't ship a row
  of tiny `.54rem` buttons just because they fit — make the screen breathe instead.
- **Information hierarchy & space economy** (the "icon + info always big enough" rule): every cell has
  ONE hero element drawn large (the item/chest/hero icon), labels are small and pinned to a
  corner/bottom, and meaning is carried by frame/color (rarity, state) more than by text. Kill dead
  space — if a panel has empty middle, the content isn't big enough. Scale the hero element *down* on
  short screens (`@media (max-height:680px)`) rather than letting it shrink to a thumbnail by default.
  See `design-language.md` → "Information hierarchy & space economy".
- **Safe-area insets** handled (`env(safe-area-inset-*)`) — nothing under the notch / home bar.
- **Orientation locked** (portrait for most casual games) and declared.
- **All player-facing text in a strings layer** (localizable); machine tokens stay English.
- **No dead ends:** every screen has a clear way back AND forward.
- **Progress is never lost:** persist to `localStorage` on every meaningful change; migrate old saves
  defensively.
- **Mute is global, persisted, and respected** by SFX, music, AND haptics.
- **One reward reveal**, one modal shell — don't fragment.
- **No silent rewards.** Every coin/gem/item/stat the player earns is *revealed* (routes through the
  one reward reveal / a floating `+N` / a bouncing chip) — never credited silently in the background.
  Earning something the player doesn't see didn't happen, emotionally.
- **A value-by-ad path and an offer are always reachable from the core loop** (when monetization is
  on). The post-win screen offers "watch to ×2", the chest queue offers "watch to skip", a daily free
  gem exists, and the shop/an offer is one tap from home — all fail-safe (no SDK / capped / offline →
  the path just hides, never blocks). Wiring lives in `web-game-foundation` monetization; this gate
  only requires the *surfaces* exist.

## 5. Acceptance checklist (the gate)

- [ ] All required screens exist and are reachable; no dead ends.
- [ ] Folder structure matches §2; no state in `ui.js`, no tunables outside `data.js`.
- [ ] Zero linear easings; press/appear/counter juice present everywhere.
- [ ] Tap = visual + audio + haptic, every time.
- [ ] Splash + loading + offline/error fail-safes verified (game survives missing art / no net / JS
      throw in splash).
- [ ] Safe-area + portrait lock; tap targets ≥44px floor, **primary/loop actions sized for a large
      thumb** (nav ~60px, dominant CTA) and in the thumb zone.
- [ ] **Each cell has one big hero element** + compact label; no dead/empty space; media-query
      scale-down on short screens (info never shrinks to an unreadable thumbnail).
- [ ] **No silent rewards** — every gain is revealed; a value-by-ad path + an offer are reachable
      from the core loop (or absent because monetization is off — never broken).
- [ ] UI icons drawn as inline SVG `<path>` by default (not emoji/PNG); re-skin via `currentColor`.
- [ ] Mute + reduced-motion honored across SFX/music/haptics/animation.
- [ ] Runs 60fps (transform/opacity only).

If any box is unchecked, the UI is not done — fix before shipping.
