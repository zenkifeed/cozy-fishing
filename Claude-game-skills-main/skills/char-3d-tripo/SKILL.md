---
name: char-3d-tripo
description: >-
  Turn 2D character art (or text) into rigged, animated 3D models with the Tripo API — an alternative
  3D backend to Meshy, often cheaper/higher-quality at image-to-3D, with text-to-3D, PBR textures,
  auto-rig, and animation retargeting. Pipeline: image_to_model / text_to_model → animate_rig →
  animate_retarget → web-optimise, loaded by the SAME game-side GLTF loader as char-3d-meshy so you
  can swap backends or run both and compare. USE whenever converting 2D characters into 3D with
  Tripo, generating 3D from a text prompt, wanting a Meshy alternative for image-to-3D, or adding
  PBR/retargeted-animation 3D characters to a web game. Requires a Tripo API key in .env. NOTE: the
  Tripo client is built fresh mirroring the Meshy pipeline (char-3d-meshy) — reuse that skill's game
  loader + optimiser. Pairs with art-gen-2d (source art) and char-3d-meshy (the sibling backend +
  shared loader). Do NOT use for static props or 2D art (art-gen-2d).
---

# Character 3D — Tripo backend

The Tripo alternative to `char-3d-meshy`. Same job (2D/text → rigged animated 3D → web), different
provider. Tripo (<https://platform.tripo3d.ai>) is frequently cheaper and stronger at image-to-3D,
supports **text-to-3D** and **PBR textures**, and has **animation retargeting**. It shares the
**game-side loader + optimiser** from `char-3d-meshy`, so a project can pick the backend per
character or run both and keep the better result.

> **Status: build-from-scratch.** Slapstick used Meshy, so there's no Tripo client to bundle yet. The
> recipe below mirrors `char-3d-meshy`'s `meshy.js` so you build a small `tripo.js` client + a
> `generate3d.js` driver, then reuse the existing loader (`models3d.js`) and `optimize3d.js`.

## Interview first (AskUserQuestion)

Before generating, ask with `AskUserQuestion`:
- **Input** (single) — `2D images (image_to_model)` · `Text prompts (text_to_model)`
- **Animations** (multiSelect) — `Idle` · `Attack` · `Hit / react` · `Win / celebrate`
- **Web optimise** (single) — `Yes (Draco + WebP)` · `No (raw)`

Use the answers to choose the Tripo task type, the retarget animations, and the optimise pass.
Confirm `TRIPO_API_KEY` is set.

## The pipeline (mirror of Meshy)

```
image_to_model | text_to_model   →  animate_rig (auto-rig)
   →  animate_retarget (attach a preset animation)   →  optimise (Draco + WebP)   →  game/assets/models/<id>/
```

## API shape

- Base: `https://api.tripo3d.ai/v2/openapi`, auth header `Authorization: Bearer tsk_…`.
- Create a task: `POST /v2/openapi/task` with `type` = `image_to_model` / `text_to_model` /
  `animate_rig` / `animate_retarget` (+ the previous task's model as input for the rig/retarget
  steps).
- Poll the task id until `status: success`, then download the model URL.
- Mirror `meshy.js`'s zero-dep REST + poll/backoff pattern; swap the endpoints/auth.

## Build steps

1. Copy `char-3d-meshy`'s `scripts/meshy-gen/` as a template → write `tools/tripo-gen/tripo.js`
   (client) + `generate3d.js` (driver) against the Tripo endpoints above.
2. **Reuse** `char-3d-meshy`'s `optimize3d.js` (gltf-transform + Draco) and the game-side loader
   (`models3d.js` + vendored `GLTFLoader`/`DRACOLoader` + `lib/draco/`) unchanged — output the same
   `game/assets/models/<id>/` layout.
3. Use the same **manifest of subjects** as Meshy (source art / text prompt + animation + humanoid
   flag) so the two backends are interchangeable.

## Per-game config

1. `.env` `TRIPO_API_KEY` (user-supplied; never commit).
2. The shared subjects manifest (image from `art-gen-2d`, or a text prompt for text-to-3D).
3. Pick animation presets (Tripo retarget) per state (idle/attack/hit/win).

## Rules

- **Same loader, same output layout** as `char-3d-meshy` — don't fork the game side; only the
  generation backend differs.
- **A-pose still helps** image-to-3D auto-rig (see `char-3d-meshy`'s rig lesson).
- **Optimise before shipping** (Draco+WebP).
- **Fail-safe loader** — missing model → procedural character.
- **Compare backends**: run Tripo + Meshy on the same subject and keep the better mesh; the shared
  loader makes them drop-in equivalents.

## Pairs with

`char-3d-meshy` (sibling backend; **reuse its loader + optimiser**), `art-gen-2d` (source art),
`gamefeel-juice` (skeletal juice on the clips).
