---
name: char-3d-meshy
description: >-
  Turn 2D character art into rigged, animated 3D models with the Meshy API, and load them in a
  no-build web game: image-to-3D (a-pose) → auto-rig (humanoid) → attach animations (idle/attack/
  hit/win by action id) → Draco + WebP optimise (≈ -95% size), with a game-side GLTF loader
  (GLTFLoader + DRACOLoader + AnimationMixer) that swaps the model in and falls back to procedural if
  it's missing. Includes the hard-won lesson that auto-rig needs art that reads as a clean bipedal
  A-pose. USE whenever converting 2D heroes/characters into 3D models, generating rigged+animated
  GLB from images, adding 3D characters to a web game, or optimising heavy GLB for web. Bundles the
  Meshy pipeline (meshy-gen/) + the game loader (models3d.js, GLTFLoader, DRACOLoader). Requires a
  Meshy API key in .env. Pairs with art-gen-2d (the 2D source art) and char-3d-tripo (alternate
  backend). Do NOT use for static props or for the 2D art pack (art-gen-2d).
---

# Character 3D — Meshy backend

Image → rigged → animated → web-optimised 3D characters via the Meshy API, plus the game-side loader
to render them. Distilled from Slapstick's Meshy pipeline (the source files live on the asset branch
and are bundled here).

## Interview first (AskUserQuestion)

Before generating, ask with `AskUserQuestion`:
- **Animations** (multiSelect) — `Idle` · `Attack` · `Hit / react` · `Win / celebrate`
- **Characters** (single) — `Humanoid (auto-rig — need A-pose art)` · `Mixed (some static fallback)`
- **Web optimise** (single) — `Yes (Draco + WebP, ~0.4MB each)` · `No (raw)`

Use the answers to set the action ids, whether to insist on A-pose source art (`art-gen-2d`), and the
optimise pass. Confirm `MESHY_API_KEY` is set.

## Bundled

- `scripts/meshy-gen/` — the pipeline: `meshy.js` (zero-dep REST client, auth `Bearer msy_…`),
  `generate3d.js` (the full pipeline driver), `optimize3d.js` (gltf-transform + draco), `probe_rig.mjs`
  (read bind-pose headlessly), `package.json`, `.env.example`.
- `scripts/game-lib/` — the game side: `models3d.js` (`Models.init/has/load` + `FighterController`,
  GLTFLoader + AnimationMixer), vendored `GLTFLoader.js` + `DRACOLoader.js` (r160, imports rewired to
  relative paths). You also need `game/lib/draco/` (the wasm decoder) at runtime.

## The pipeline

```
image-to-3d (meshy-6, a-pose)  →  rig (/v1/rigging, HUMANOID only)
   →  animations (/v1/animations, action_id: idle/jab/slap-reaction/victory…)
   →  optimize3d.js (weld/dedup/prune + WebP textures + Draco)   →  game/assets/models/<id>/
```

Slapstick: 588MB → 42MB after optimise (~0.4MB/hero loaded). Rigged+anim ≈ 38 credits/char.

## Game side

- Vendored `GLTFLoader` + `DRACOLoader` (Draco GLB **requires** DRACOLoader; set
  `decoderPath './lib/draco/'`, type wasm).
- `Models.load(id)` → normalize bbox + AnimationMixer; `setFighters`/`loadFighter` parents the model
  and hides the procedural mesh; `FighterController` maps states (idle/attack/hit/win) to clips, or
  drives them **procedurally on the skeleton** when a character only has an idle clip.
- **Fail-safe:** missing model → procedural character. The game never depends on a model existing.

## ⚠️ The auto-rig lesson (most important)

Meshy auto-rig fails (`422 Pose estimation failed`) unless the **2D art reads as a clean bipedal
A-pose**: two separated arms + two separated legs, arms a little out, NOT crossed / in front /
raised, no prop covering the torso, full body head-to-toe. A "dynamic fighting pose, gloves up" or a
boxy / prop-holding silhouette breaks rigging. If a character won't rig, **regenerate the 2D art**
(`art-gen-2d`) in an A-pose first, then re-run Meshy. Non-humanoid characters fall back to a static
mesh.

## Per-game config

1. A manifest of subjects: source 2D image (from `art-gen-2d`) + the animation action ids you want +
   a humanoid flag.
2. `.env` `MESHY_API_KEY` (user-supplied; never commit).
3. Run `generate3d.js` (skips existing; `--id <id> --force` to redo one), then `optimize3d.js`.

## Rules

- **A-pose or no rig.** Feed bipedal A-pose art; regenerate art if rigging fails.
- **Optimise before shipping** — raw Meshy GLB is ~40MB each; Draco+WebP gets it to ~0.4MB.
- **Fail-safe loader** — missing/failed model → procedural; never block on 3D.
- **Verify headless** with `probe_rig.mjs` (gltf-transform) when the browser preview is unreliable.

## Pairs with

`art-gen-2d` (the 2D source — feed A-pose art), `char-3d-tripo` (alternate backend, same game loader),
`gamefeel-juice` (procedural skeletal juice on top of the clips).
