---
name: vfx-import
description: >-
  Import pre-made / pro VFX (flipbook sprite sheets, particle effects) into a web game's asset pack
  and wire them in with a consistent blend convention: additive "add" FX (sparks, rings, glows,
  speed-lines, impacts) drawn white/additive so stray pixels vanish and read as light, versus
  "normal" FX (sweat, debris, confetti) drawn with normal blend + tint. Slices flipbooks into frames
  and registers them as fx assets the scene can play. USE whenever importing VFX / particle effects /
  flipbook sprite sheets into a game, adding hit/impact/explosion effects from an asset library, or
  setting up the additive-vs-normal FX blending convention. Bundles import_vfx.mjs + import_fx_impact.mjs.
  Pairs with gamefeel-juice (when/how to fire FX on the impact frame) and art-gen-2d (generated FX).
  Do NOT use for generating new art (art-gen-2d) or 3D models (char-3d-*).
---

# VFX Import

Bring professional VFX (flipbook sheets, effect libraries) into the game's fx asset set with a clean,
consistent blending convention so they composite correctly on any background. Distilled from
Slapstick's VFX import pipeline.

## Interview first (AskUserQuestion)

Before importing, ask with `AskUserQuestion`:
- **Source format** (single) — `Flipbook sprite sheets` · `Individual frame folders`
- **Effects to import** (multiSelect) — `Sparks / impacts (add)` · `Rings / glows (add)` ·
  `Debris / confetti (normal)` · `Trails / speed-lines (add)`

Use the answers to set the slicing (cols/rows/fps) and the per-effect `add` vs `normal` blend tag —
the choice that makes imported VFX composite correctly.

## Bundled

- `scripts/import_vfx.mjs` — import a VFX source (e.g. a folder/Drive export of flipbook sheets) →
  slice into frames → register as `fx.<name>` assets with the right blend tag.
- `scripts/import_fx_impact.mjs` — the impact-FX variant (contact bursts).

## The blend convention (the key idea)

Tag every FX as **`add`** or **`normal`** so it composites right regardless of background:

- **`add` FX** — sparks, stars, rings, speed-lines, glow, impact flashes. Draw **AdditiveBlending,
  white**. Black/transparent leftovers from the cutout become invisible, and the effect reads as
  emitted light. This is what makes imported sheets look clean over a dark or busy scene.
- **`normal` FX** — sweat, teeth, debris, confetti, slippers. Normal blend + a tint. These are
  "solid" objects, not light.

Pick the tag per effect at import time; the scene's FX player branches on it.

## Pipeline

1. Point `import_vfx.mjs` at the VFX source folder.
2. It slices each flipbook into frames and writes `fx.<name>` entries (frame strip + blend tag) into
   the asset set / manifest.
3. The scene plays an fx by id at a spawn point; `add` → additive white, `normal` → blend + tint.
4. Vary spawn scale/rotation/count so repeated bursts don't look stamped.

## Per-game config

1. The VFX source location + the name→blend-tag mapping (which effects are `add` vs `normal`).
2. Frame layout of your flipbook sheets (cols/rows/fps).
3. The spawn API your scene uses to play `fx.<name>`.

## Rules

- **Tag add vs normal at import.** Getting this wrong is why imported VFX look like grey boxes or hard
  rectangles — `add` effects MUST be additive-white.
- **Fire FX on the impact frame**, not on input (see `gamefeel-juice` → timing).
- **Vary per spawn** (scale/rotation/count) to avoid the stamped look.
- **Fail-safe**: missing fx art → fall back to a procedural canvas burst, so the effect layer never
  blocks rendering.

## Pairs with

`gamefeel-juice` (when/how to fire FX for impact), `art-gen-2d` (generate FX in-style when you don't
have a library), `procedural-audio` (pair the burst with its sound on the same frame).
