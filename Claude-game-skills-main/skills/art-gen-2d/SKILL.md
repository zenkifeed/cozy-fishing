---
name: art-gen-2d
description: >-
  Generate a game's full 2D art pack with the Google Gemini image API ("nano banana 2") — heroes,
  enemies, items/equipment, currencies, chests, icons, backgrounds, FX, splash, bundle/event art,
  and sprite-strip animations — then cut out transparent PNGs, optimise for web, and contact-sheet
  the result. The art roster derives from the game's data.js via a manifest so art and balance never
  drift, and every asset has a procedural fallback so the game is playable before any art exists.
  Default model is nano banana 2 flash (gemini-3.1-flash-image-preview); Nano Banana Pro
  (gemini-3-pro-image-preview) is available for best quality. USE whenever the user wants to generate game art / sprites /
  icons / an asset pack, "gen the art/assets", make hero or item images, regenerate a category in a
  consistent style, or cut out / optimise generated images. Requires a Gemini API key in a local
  .env. Pairs with game-ui-ux (the flat-comic style clauses) and char-3d-* (which take 2D heroes
  into 3D). Do NOT use for 3D models (char-3d-meshy / char-3d-tripo) or non-art tasks.
---

# 2D Art Pack Generator (Gemini / nano banana 2)

A game-agnostic pipeline that turns your `data.js` roster into a complete, on-style 2D art pack and
wires it in behind a fail-safe loader. Split out of the old `prototype` skill so any project can
generate art without scaffolding a whole game.

## Interview first (AskUserQuestion)

Before generating, ask the user with `AskUserQuestion` (skip any you can infer from the GDD/`data.js`
or the `game-ui-ux` theme):
- **Art style** (single) — `Flat-comic (Supercell look)` · `Painterly / rendered` · `Pixel art` ·
  `Minimal vector`
- **Resolution** (single) — `1K (fast/cheap)` · `2K (retina; same price as 1K on Pro)`
- **Categories now** (multiSelect) — `Characters` · `Items / equipment` · `Icons / currencies` ·
  `Backgrounds / FX / splash`
- **Model** (single) — `nano banana 2 — flash (default, faster/cheaper)` · `Pro (best quality)`

Use the answers to set the prompt style clauses, `GEMINI_IMAGE_SIZE`, the `--only` category list, and
`GEMINI_MODEL`. Confirm the API key is set before spending.

## What it produces

```
assets/<category>/<id>.png      — generated + cut-out art
assets/manifest.json            — the index every Assets.get(id) reads
```

Categories are whatever your game needs: `heroes, avatars, equipment, slots, currencies, chests, ui,
fx, textures, backgrounds, splash, bundle, event, brand`.

## The one file you customise: `manifest.js`

Copy `scripts/manifest.template.js` → your project's `tools/asset-gen/manifest.js` and make it
**derive the asset list + prompts from `data.js`** — one loop per category, one spec per roster
entry. Name entries with stable `key`s so ids stay `hero.<key>` etc. and the art tracks the game
automatically. The **style clauses** in the prompts are what keep everything on-brand — use the
flat-comic clauses from the `game-ui-ux` skill (`design-language.md`): "1–2 tone steps, NO soft
gradients/rim/glow, heavy ink outline, Brawl Stars / Clash Royale". Drift words to avoid: soft
gradient, glossy, rim light, airbrush, photoreal, magical glint.

## UI icons & emoji replacement (a roster, not just characters)

The pipeline isn't only for heroes — it generates the small **UI icon set** too (move/ability icons,
currency/stat glyphs, shop-offer badges), and the same data-derived discipline applies.

- **Derive the icon roster from `data.js`, exactly like characters.** One loop builds an icon spec per
  move/stat/offer (e.g. `ui.<key>` from a `move_emoji` map), so adding a move in the game adds its
  icon spec automatically — the icon set can never silently drift from the gameplay.
- **VOXEL icon style variant** — when the game's characters are blocky/3D (Minecraft/Roblox/Crossy
  voxel), match the icons to that DNA instead of flat-comic. Prompt clauses: *"a single 3D VOXEL game
  icon, blocky low-poly cube object built from solid cuboids, flat toon shading (one flat color per
  face + a darker shaded face), thin dark outline, STRICTLY blocky — NOT smooth/rounded/glossy/
  painterly, bright saturated palette, object centered & large, slight 3/4 view, floating, no ground
  shadow"*. (Flat-comic clauses stay the default — pick one family per game and keep all icons in it.)
- **Small-icon framing for a clean cutout:** one object, centered, filling ~70–80% of the frame,
  floating, on a **flat pale-gray `#d9d9d9` studio background** with even lighting — `cutout.js`
  flood-fills that uniform gray to transparent, so a non-uniform background defeats the matte.
- **Replace emoji / placeholder art the fail-safe way.** To upgrade an emoji-driven surface (shop
  offers, ability buttons) to generated art: add the icon category, tag the data entry with an `art`
  id, and render through a **PNG → SVG-path → emoji fallback chain** (`artImg(id, fallback)`): show the
  generated PNG if loaded, else an inline SVG glyph, else the emoji. The UI never blocks on art and
  re-skins for free before any asset exists.

## Setup

```bash
mkdir -p tools/asset-gen && cp -R <this-skill>/scripts/. tools/asset-gen/
cd tools/asset-gen && npm install          # sharp for cutout/optimise/spritesheet (generate is zero-dep)
cp .env.example .env                        # then the USER fills GEMINI_API_KEY
```

⚠️ **API key handling:** the user gets a free key at <https://aistudio.google.com/apikey> and puts it
in `.env` **themselves**. Never ask for the key in chat, never write it to a file, never commit it
(`.env` is gitignored). Confirm it's set before generating.

`.env` also sets `GEMINI_MODEL` (default **nano banana 2 flash** = `gemini-3.1-flash-image-preview`; Pro = `gemini-3-pro-image-preview`) and
`GEMINI_IMAGE_SIZE` (`512`/`1K`/`2K`/`4K`; 2K is same price as 1K, only 4K costs more).

## Generate

```bash
node generate.js --list                    # plan + rough cost — NO key, NO cost
node generate.js                           # generate everything still MISSING (skips existing)
node generate.js --only heroes             # one category (iterate style cheaply)
node generate.js --id hero.knight --force  # regenerate exactly one
node generate.js --only heroes -m gemini-3-pro-image-preview       # Nano Banana Pro for best quality
node generate.js --id hero.knight --ref resources/ref-knight.jpg   # condition on a reference image
```

**Reference conditioning (`--ref`):** pass one or more reference images and they're sent as image
parts *before* the text prompt, so Gemini conditions on them — use it to keep a character's
style/anatomy consistent across many poses/frames, or to lock an app icon to an existing render.

Then post-process:

```bash
node cutout.js        # flat-bg sprites/icons → transparent PNGs (skips already-matted)
node spritesheet.js   # single sprite → multi-frame animation strip
node optimize.js      # downscale + recompress 2K masters to on-screen sizes
node montage.js       # contact-sheet the whole pack to eyeball consistency
```

## Hard rules

- **Skip already-generated art.** `generate.js`/`spritesheet.js` skip any asset whose file exists, so
  a re-run only fills gaps + retries failures. Regenerate one with `--id <id> --force`; **never
  blanket `--force`** a whole pack (it re-bills everything).
- **Never matte twice.** `cutout.js` measures existing transparency and skips already-cut images —
  double-matting samples transparent corners and eats the subject. Re-cut one deliberately with
  `--file <path> --force` and check the result.
- **Playable-first / fail-safe.** Every `Assets.get(id)` returns the image or `null` → the game draws
  procedurally. Generate categories incrementally; never block gameplay on art. (The loader is in
  `web-game-foundation` → `scaffold.md`.)
- **Single source of truth.** The manifest derives from `data.js`; don't hand-duplicate roster data
  into the asset tool.
- **Model quirks:** Pro often returns 503 "high demand" → fall back to flash. Pro at 2K returns
  `.jpg` (cutout converts to png; the manifest path is updated). "Seamless/photoreal" texture prompts
  can trip `IMAGE_RECITATION` → reword to "hand-painted stylized NON-photographic".

## Pairs with

`game-ui-ux` (the style clauses + icon set), `char-3d-meshy`/`char-3d-tripo` (consume the 2D hero
art to build 3D models), `web-game-foundation` (the fail-safe asset loader these assets feed).
