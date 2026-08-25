# The juice toolbox — technique catalog

Each technique with what it's for + a concrete recipe. Mix to taste; scale by event importance (see
the tier budget in SKILL.md). Slapstick values are given as proven starting points.

## Screen shake (trauma model)

Sells impact + scale. Don't add a fixed shake per hit — use a **trauma** accumulator so stacked hits
don't oversaturate:

```
trauma = min(1, trauma + amount)         // crit adds more than a jab
shake  = trauma^2                          // square it → small hits barely shake
offset = shake * MAX * (noise(t)·2-1)      // translate the camera/canvas, both axes
trauma -= decay * dt                        // bleeds off every frame
```

Apply as a `transform: translate()` (never layout). Reserve real shake for medium+ events; UI taps
get none.

## Hit-stop / freeze-frame

The single highest-ROI move. On the impact frame, **freeze the simulation** for a beat so the brain
registers contact, then resume:

- Normal hit ≈ **60–90ms**, crit/KO ≈ **120–160ms**. Scale by power.
- Implement by scaling `dt → 0` (or near 0) for the freeze window, so *everything* (animation, VFX,
  camera) holds together. Because juice runs on **scaled dt**, it stays synced through the freeze.
- Pair with the flash + sound on the same frame.

## Squash & stretch

Reads as elasticity/weight. Volume-preserving: when you scale up one axis, scale down the other.

- **Impact pop on the receiver:** scale to ~`1.22x / 0.83y` on contact, then **elastic** back to `1`.
  (Slapstick crit pop = 1.22/0.83.)
- **Anticipation squash** before a jump/strike; **stretch** along the motion vector while moving.
- Apply on a wrapper transform so it never fights the base animation.

## Anticipation & follow-through

- **Anticipation:** a wind-up *opposite* the action (pull back before the punch, crouch before the
  jump). Even ~0.1–0.2s sells weight and lets the eye predict.
- **Follow-through:** the body/camera overshoots past the rest pose and settles back (overshoot
  easing). Nothing stops dead.
- **Whole-body commitment / lunge:** drive the root toward the target on a strike (wind back
  `-dir*0.08` → lunge `+dir*0.32` → settle), so even a static rig "throws" the action.

## Impact flash

A 1–3 frame brightness spike on the struck object (white-out the sprite / additive material) on the
impact frame. Cheap, enormously effective for "it connected."

## Particles & VFX bursts

A burst at the contact point. Convention that keeps art clean on any background:

- **`add` fx** (spark, star, ring, speed-lines, glow, impact): draw **AdditiveBlending, white** —
  black/transparent leftovers vanish, reads as light.
- **`normal` fx** (sweat, debris, confetti, tooth): normal blend + tint.
- Vary count/scale/rotation per spawn so bursts never look stamped.

## Camera punch / breathe / auto-frame

A live camera makes everything feel cinematic (Slapstick ports SF/KOF/MK/DBZ moves):

- **Punch:** a quick dolly/zoom toward the action **timed to the impact frame**, easing back. The
  punch must land on contact, not on input.
- **Breathe:** a constant subtle push/pull so the camera is never dead, even idle.
- **Auto-frame:** keep the relevant subjects framed (lerp toward a goal that contains them); for
  showrooms, sway 3/4 instead of full spin (full spin sweeps wide poses out of frame).

## Slow-mo

Ramp `timeScale` down (e.g. → 0.2) for a beat on a finisher / huge reward / last-hit, then ramp
back. Combine with a freeze at the very moment, then slow-mo the aftermath. Duck the music under it.

## Trails / smear

On fast motion, leave a streak (motion-blur smear, after-image, or a stretched silhouette) so speed
reads even at 60fps. Great for dashes, fast strikes, swipes.

## Number juice

Feedback for any quantity change:

- **Floating `+N`** that rises + fades from the source.
- **Scale punch** on the changed counter (pop to 1.3 → settle).
- **Tween the counter** (roll up), never snap.
- Color/size by magnitude (a crit number is bigger + hotter).

## Combo / streak flow

Escalate feedback as a streak builds (pitch rises, shake grows, a "FLOW" chain brag) so momentum is
*felt*, not just counted. Reset cleanly on break.
