# Timing & easing — the impact-frame model

Juice that's mistimed reads as broken. This is the timing discipline that makes the toolbox land.

## The impact-frame model

Every impactful action is a timeline with one frame that matters most — **the impact frame**. Build
the action around it:

```
input ──▶ anticipation ──▶ ▣ IMPACT FRAME ──▶ reaction/recovery
          (wind-up)          (all feedback here)   (follow-through, settle)
```

On the **impact frame** fire, on the same tick: hit-stop, flash, screen shake, camera punch, sound,
haptic, particle burst, number pop. Before it: anticipation. After it: recoil + settle.

### The 448ms rule

Feedback must be timed to **contact**, not to **input**. Slapstick's slap curve peaks (hand reaches
the target) at **p=0.60** of a 0.75s swing → **448ms**, deliberately matched to the **450ms** game
impact. If you fire the shake/sound on the button press instead, the hit feels disconnected no matter
how good each effect is. Measure your real contact moment and align every effect to it.

## Timing windows (proven starting points)

| Phase | Duration | Notes |
|---|---|---|
| Anticipation (wind-up) | ~0.10–0.30s | pull back / squash; longer = heavier |
| Strike → contact | tuned so the peak == impact (e.g. 448ms of a 0.75s attack) | the anchor |
| Hit-stop / freeze | 60–90ms normal · 120–160ms crit/KO | scale by power |
| Reaction recoil | ~0.5s | receiver pop, then settle |
| Recovery / return | ~0.4–0.75s | overshoot back to rest |
| Win / celebrate | ~1.2s | 2-beat |

Keep action durations **in nip with the loop** — a slap reaction clip of 4.9s against a 0.54s turn
feels broken (the receiver flinches for seconds). Slapstick scrapped long mocap clips and drove
attack/hit/win procedurally at loop-matched durations (attack 0.75s, hit 0.5s, win 1.2s).

## Easing curves

Never linear. Use named curves:

```css
--ease-pop:cubic-bezier(.34,1.56,.64,1);   /* back-out overshoot — pops, appears, rewards */
--ease-out:cubic-bezier(.22,1,.36,1);      /* ease-out-quint — settles, camera, transitions */
--ease-snap:cubic-bezier(.5,0,.1,1);       /* quick — toggles */
/* elastic / spring for squash-return: overshoot past 1 then oscillate to rest */
```

- **Entrances / rewards:** overshoot (`--ease-pop`) — life comes from passing the target then
  pulling back.
- **Strike envelope:** ease-in to contact (accelerate into the hit), then snap.
- **Recoil/settle:** elastic or back-out, never linear.

## Scaled-dt: keep juice synced under slow-mo & freeze

Run all juice (procedural animation, camera, VFX, shake) on a **scaled dt** that the hit-stop and
slow-mo modulate. Then a freeze or a slow-mo automatically holds *everything* together — the
animation peak, the camera punch, and the particle all stay locked to the impact instead of drifting
apart. This is why Slapstick's proc animation + camera + FX stay synced even during the KO freeze.

## Reduced motion

Read `prefers-reduced-motion` once and keep a `motionScale` (Slapstick ≈ **0.4–0.55**):

- **Cut screen shake hardest** (or to zero) — it's the most nausea-inducing.
- Scale squash/lunge/camera-move amplitude by `motionScale`.
- **Keep audio + a softened haptic** and keep the flash — never reduce feedback to nothing.
- Make the controller self-contained: read the media query inside the feel layer, don't thread a
  flag through the whole game.
