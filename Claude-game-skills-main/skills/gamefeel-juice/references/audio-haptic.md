# Audio & haptic coupling

Two of the three feedback channels. The visual gets the credit, but missing audio or haptic is the
most common reason an action feels flat. Couple them tightly to the impact frame.

## Couple to the impact frame

Fire the sound AND the haptic on the **same frame** as the visual impact (see
`timing-and-easing.md`). A sound that lands even 80ms late de-syncs the whole hit. Drive them from the
same impact callback that triggers the shake/flash.

## Audio: vary everything (anti-fatigue)

Identical sound every repetition fatigues within seconds. With a procedural synth (`procedural-audio`
skill: `sound.js`/`music.js`) variation is free:

- **Pitch jitter** ±a few percent per trigger.
- **Magnitude/brightness** by power — a crit is louder + brighter than a jab.
- **Layer** a transient (click/snap) + a body (tone/noise) so hits have attack *and* weight.
- Map distinct synth voices to distinct events (whoosh / slap / block / perfect / KO) so the ear
  reads what happened without looking.
- **Crowd / ambient bed** at a low level driven by intensity (0..1) makes a scene feel alive; lift it
  on big moments.

## Duck the mix on big moments

On a finisher / huge reward, briefly **duck the music** so the impact + its sound punch through, then
restore. Slapstick: duck **1.6s at 0.22** on a KO, **2.2s at 0.18** on a fatality. Implement as a
`setTargetAtTime` on the music gain; tempo-aware. This is what makes a climax feel like one.

## Route audio through one master bus

Run SFX + music through a shared master gain/`audioBus()`. Benefits:

- The global mute toggle controls everything from one place.
- A screen recorder can **tap the master** so the captured clip has the game audio (Slapstick's share
  clips include the synth music + hits because both go through the bus the recorder taps).
- Ducking/crossfades happen in one graph.

## Haptics: the third channel

- **iOS:** `navigator.vibrate` does **nothing** in WKWebView — use `@capacitor/haptics` (Taptic
  Engine). Fall back to `navigator.vibrate` on web/Android. (Wired by `web-game-foundation`.)
- **A small pattern vocabulary**, mapped to action *kinds*, not specific events:
  `tap` (light) · `primary` (medium action) · `reward` (a celebratory double) · `select` · `toggle`
  · `back`. Reuse the vocab across the game so the hand learns the language.
- **Scale + vary by power** like audio; a crit buzzes harder than a tap.
- **Respect the global mute** — haptics off when sound is off (or give them their own toggle, but
  default to following mute).
- **Reduced motion:** keep a *softened* haptic rather than removing it; it's the least nauseating
  channel and often the most legible.

## Guarantee feedback on EVERY clickable — one delegated listener

The reliable way to ensure *nothing* ships without tap feedback is **not** to wire each button by
hand — it's one delegated listener that fires sound + haptic for any clickable. Per-button wiring
always misses something (a `<div>` with `onclick`, a freshly-rendered cell). Slapstick's `Sound`
binds once, in capture, passively, on `pointerdown`:

```js
const CLICK_SEL = 'button,a[href],[role="button"],summary,' +
  '.eq-slot,.sm-video,[data-pick],[data-slot],[data-c]';   // + your dynamic-onclick divs
function findClickable(t){
  const hit = t.closest?.(CLICK_SEL); if (hit) return hit;
  for (let n=t,i=0; n&&n!==document.body&&i<5; n=n.parentElement,i++)  // fallback: cursor:pointer
    if (getComputedStyle(n).cursor === 'pointer') return n;
  return null;
}
document.addEventListener('pointerdown', (e) => {
  if (e.button) return;                                  // left/touch only
  const el = findClickable(e.target);
  if (!el || el.closest('[disabled],[aria-disabled="true"],.disabled')) return;
  Sound.tap(kindOf(el));                                 // blip + vibrate(HAPTIC[kind])
}, { capture:true, passive:true });
```

- **`kindOf(el)`** classifies the element by class into the haptic/audio *kind* vocab
  (`reward`/`primary`/`back`/`toggle`/`select`/`tap`) so a claim button feels different from a back
  button — without per-button code.
- **Why `pointerdown`, not `click`:** feedback fires on finger-down (instant), and still fires for
  elements that `preventDefault` the click.
- **Respect disabled** (`[disabled]`, `.disabled`, `aria-disabled`) so dead buttons stay silent.
- This is the floor; *heavy* moments (a hit, a KO, a reward reveal) still fire their own richer
  three-channel juice on the impact frame on top of this.

## Quick wiring checklist

- [ ] **One delegated `pointerdown` listener** fires tap feedback for every clickable (incl. dynamic
      `onclick` divs) — no button relies on per-element wiring; disabled stays silent.
- [ ] Sound + haptic fire on the impact frame, with the visual.
- [ ] Pitch/magnitude varied per trigger (no identical repeats).
- [ ] Distinct voice per event kind.
- [ ] Music ducks on finishers/big rewards, then restores.
- [ ] Everything through one master bus (mute + recorder tap).
- [ ] iOS haptics via Capacitor plugin, `navigator.vibrate` fallback.
- [ ] Mute + reduced-motion honored.
