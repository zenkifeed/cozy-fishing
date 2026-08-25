---
name: gamefeel-juice
description: >-
  The game-feel and juice toolbox — how to make actions feel impactful and satisfying in any game:
  the feedback discipline (every action reacts on visual + audio + haptic channels), and the
  technique catalog with concrete recipes — screen shake, hit-stop / freeze-frame, squash & stretch,
  anticipation & follow-through, impact pop / flash, particle & VFX bursts (additive vs normal),
  camera punch / breathe / auto-frame, slow-mo, number juice, audio variety / pitch variation, and
  haptic coupling — all timed to the impact frame and reduced-motion aware. USE whenever a game (or a
  specific interaction, ability, hit, pickup, level-up, or UI moment) feels flat, weak, or
  unsatisfying and needs more "feel"; when adding screen shake / hit-stop / particles / camera
  punch; when polishing impact, feedback, or "juice"; or when deciding how much juice an action
  deserves. Pairs with game-ui-ux (UI motion floor), procedural-audio (the audio channel), and
  web-game-foundation (haptics). Excludes a specific combat engine — these are reusable techniques,
  not battle logic.
---

# Gamefeel & Juice

Gamefeel is the **feedback layer** between input and outcome — the shake, the freeze, the pop, the
sound, the buzz that makes a tap feel like it *hit something*. The mechanics can be identical; juice
is the difference between "I pressed a button" and "I felt that." This skill is the reusable
toolbox, distilled from Slapstick's gamefeel-polish pass, applicable to any game and any
interaction (a hit, a pickup, a level-up, a button, a reward).

It is technique knowledge, not a file to copy. Read the references for recipes; apply judiciously.

## The one principle: every action reacts on three channels

For any action worth feeling, the response fires on **all three** channels, **timed to the moment of
impact** (not the moment of input):

1. **Visual** — motion/scale/flash/shake/particle.
2. **Audio** — a sound with variation (`procedural-audio`).
3. **Haptic** — a buzz (`@capacitor/haptics`, `navigator.vibrate` fallback).

Missing a channel is the most common reason something feels flat. A hit with no sound, a reward with
no buzz, a button with no recoil — each reads as "broken" even when the logic is correct.

## The reference docs

| Doc | Covers |
|---|---|
| `references/toolbox.md` | the technique catalog: shake, hit-stop, squash/stretch, anticipation/follow-through, impact pop/flash, particles/VFX, camera punch/breathe/auto-frame, slow-mo, trails/smear, number juice |
| `references/timing-and-easing.md` | the impact-frame model, easing curves, anticipation→strike→recovery windows, hit-stop scaling, reduced-motion |
| `references/audio-haptic.md` | coupling visual to sound + haptics, pitch/variation to avoid fatigue, ducking the mix on big moments |

## The core technique: anticipation → impact → reaction (with a freeze at the peak)

Every impactful action has three phases; juice lives in nailing their timing:

- **Anticipation** (wind-up): pull back / squash / charge before the action. Sells weight; primes
  the eye. (Slapstick: arm winds back, body loads.)
- **Impact** (the strike frame): the single frame everything is timed to. On it, fire **all of**:
  a **hit-stop / freeze** (~60–130ms; scale by power), a **flash**, a **screen shake**, a **camera
  punch**, the **sound**, the **haptic**, and a **particle burst**.
- **Reaction** (follow-through / recovery): the receiver recoils (squash/stretch pop), the camera
  settles, numbers pop. Ease back with overshoot.

> The #1 mistake: feedback fires on *input* instead of on the *impact frame*. If your strike's
> contact is at t=450ms, the shake/sound/flash must land at 450ms, not at the press. Slapstick tunes
> its hit curve so the hand peaks at **448ms** to match a **450ms** impact — that 2ms is the whole
> game. (See `timing-and-easing.md`.)

## How much juice? (don't over-juice)

Scale juice to the event's importance — a tiered budget:

- **Light** (UI tap, minor pickup): press recoil + blip + tiny haptic. No shake.
- **Medium** (a normal hit, a small reward): + squash/stretch pop + short hit-stop + a particle + a
  small camera punch.
- **Heavy** (a crit, a KO, a big reward, level-up): + bigger freeze + flash + screen shake + slow-mo
  + audio duck + strong haptic + confetti/VFX burst + camera move.

Over-juicing everything is as bad as no juice — if every tap shakes the screen, nothing reads as big.
Reserve the heavy moves for the moments that matter.

## Make the juice carry IDENTITY (you can tell who/what from feel alone)

Juice isn't only "impact" — it's also **readability**. When many actors/abilities share a screen, the
feedback should tell the player *who is acting and which action it is* without reading a label:

- **Per-actor signature.** Give each character/weapon/ability an `element` + `tint` + `particle`
  (fire/ice/elec/blood/gold/shadow/wind/sound/magic…). Drive the impact particles, the charge glow,
  and the KO burst from it, so two actors doing the *same* move still look unmistakably different.
  Provide a fallback derivation so nothing ever ships "flavorless" (Slapstick infers from the
  character's finisher style when no explicit element is set).
- **Per-action motion.** Map each action to a distinct animation from a small pose library (jab /
  hook / overhead / lunge / uppercut…), so the *motion* reads the move. A **trail/afterimage colored
  by the actor's element** is the cheapest way to make even shared base-motions look unique.
- **Surface status ON the actor, not only the HUD.** Render active states (stun, bleed, weaken) as
  small icons that **appear above the actor's head, hover, and auto-clear on expiry**, synced from the
  real game state — so "who is bleeding / stunned" is legible at a glance mid-action. Use cached
  textures + a sprite pool (see the perf rule below).

## Choreograph signature moments as a data DSL (not hand-coded per case)

For climactic, repeatable spectacles (a Special, a finisher/fatality, a level-up sequence), don't
hand-code each variant. Build a **library of motion primitives** and express each variant as **data —
an array of primitives dispatched by id**, with FX that auto-escalates with the step index, and a
**safe generic fallback** when an id has no script. Slapstick's Special is a 12–22-hit combo chain
choreographed per-hero this way (dispatched like its fatality system). This scales to dozens of unique
sequences from ~a dozen primitives, keeps them tunable as data, and never crashes on a missing entry.

## Hard rules

- **Time feedback to impact, not input.** (The 448ms rule.)
- **Three channels or it's flat.** Visual + audio + haptic on every action that matters.
- **Guarantee the tap-feedback floor with one delegated listener, not per-button wiring.** A single
  capture-phase `pointerdown` handler fires sound + haptic for any clickable (incl. dynamic `onclick`
  divs, via a `cursor:pointer` fallback), classified into a kind vocab — so nothing ever ships mute.
  (See `audio-haptic.md` → "Guarantee feedback on EVERY clickable".)
- **Animate transform/opacity only.** 60fps; shake/scale/flash must never trigger layout.
- **Pool/reuse GPU resources on hot juice paths — never build per-frame.** Juice that fires rapidly
  (a combo counter, repeated impact pops, floating numbers) must not allocate a fresh
  canvas→texture/mesh each time. Building "N HIT" text as a new `CanvasTexture` per hit stutters even
  strong GPUs once a 12–22-hit combo fires it dozens of times in ~5s (one GPU upload per frame). Cache
  by content key (an LRU of textures) and reuse sprites from a pool — the most common cause of "juice
  causes jank" is per-frame allocation, not the effect itself.
- **`prefers-reduced-motion`:** scale all motion down (Slapstick uses `motionScale ≈ 0.4–0.55`),
  cut screen shake hardest, but **keep audio + a softened haptic** — never strip feedback to zero.
- **Vary repeated feedback.** Identical sound/shake every time fatigues fast — jitter pitch,
  magnitude, and particle count (see `audio-haptic.md`).
- **Respect the global mute** for sound AND haptics.
- **Don't animate on `rAF` for background-safe UI moments** — rAF is throttled when backgrounded;
  CSS class toggles still fire.

## Pairs with

`game-ui-ux` (sets the UI motion floor; this adds depth), `procedural-audio` (the audio channel,
with built-in pitch variation + ducking), `web-game-foundation` (haptics via Capacitor). The
in-battle camera director / combat hit logic from Slapstick is the *proof* of these techniques but is
combat-specific and not bundled — these recipes are engine-agnostic.
