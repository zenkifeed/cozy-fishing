# SLAPSTICK — Gemini asset pipeline

Generate the game's full 2D art pack **and the 3D fighters' surface textures**
with the Google Gemini image API (default model **`gemini-3.1-flash-image-preview`** — Nano Banana 2).

The game is **100% playable with zero art** — every asset is a fail-safe upgrade
that degrades back to the procedural look if the file is missing. So you can
generate one category at a time and never block gameplay.

## 0. One-time (already done in this branch)

```bash
# tooling copied into tools/asset-gen/, sharp installed, .env created.
```

`manifest.js` is the only game-specific file. It derives the whole asset list
from the game's own data — `game/js/data.js` (roster) + `game/js/gear.js`
(sets/slots/boxes) — so the art roster never drifts from gameplay.

## 1. ⚠️ Put your API key in `.env`  (required, never committed)

`.env` already exists with the model preset. Open it and paste your key:

```
# tools/asset-gen/.env
GEMINI_API_KEY=YOUR_KEY_HERE
GEMINI_MODEL=gemini-3.1-flash-image-preview
#GEMINI_IMAGE_SIZE=2K        # optional: 512 | 1K | 2K | 4K (default ~1K)
```

Free key: <https://aistudio.google.com/apikey>. `.env` is git-ignored.

## 2. Preview the plan (no key, no cost)

```bash
cd tools/asset-gen
node generate.js --list        # 101 images, ~$3.9 on flash (~$13.5 on Pro at 1K) — full breakdown
```

## 3. Generate

```bash
node generate.js                       # everything still missing (skips existing)
node generate.js --only textures       # just the 3D material maps (cheap, 8 imgs)
node generate.js --only fx,textures    # iterate on a category first
node generate.js --id hero.hero_chad --force   # redo ONE asset
```

Skips any file that already exists — a re-run only fills gaps. **Never** blanket
`--force` a whole pack (re-bills everything). The default flash model is cheap to
iterate on; do a final pass on the Pro model with `-m gemini-3-pro-image-preview`
when you want best quality.

Images land in `game/assets/<category>/…` and an index in
`game/assets/manifest.json` (what the game's loader reads).

## 4. Post-process (needs `sharp`, already installed)

```bash
node cutout.js        # subjects (heroes/avatars/equipment/slots/currencies/chests/fx-normal)
                      #   → flat pale bg flood-filled to transparent. Skips already-matted.
                      #   DON'T cut: textures (tileable), backgrounds (opaque), additive fx.
node optimize.js      # downscale + recompress 2K masters for web (in place)
```

## 5. Categories & where each wires into the game

| Category     | Aspect | Cut out? | Used by |
|--------------|--------|----------|---------|
| `heroes`     | 3:4    | yes      | full-body roster/showcase art (`hero.<id>`) |
| `avatars`    | 1:1    | yes      | **`portraits.js`** — drop-in avatar, replaces the 3D bust render |
| `equipment`  | 1:1    | yes      | one signature icon per gear **set** (`set.<id>`) |
| `slots`      | 1:1    | yes      | generic gear-slot icons (`slot.<glove…>`) |
| `currencies` | 1:1    | yes      | coin / gem / shard / dust / sweat / clan_coin / ticket / crown |
| `chests`     | 1:1    | yes      | the 4 lootbox tiers (`chest.<silver…>`) |
| `fx`         | 1:1    | mixed    | particle/impact sprites for `scene.js` (`add` = on black, additive) |
| **`textures`** | 1:1  | **no**   | ⭐ **seamless material maps for the 3D fighters** — see below |
| `backgrounds`| 16:9 / 9:16 | no  | `bg.arena` → arena dome backdrop (`scene.js`); `bg.menu`, `bg.splash` |
| `brand`      | 1:1 / 9:16 | yes/no | `brand.app_icon`, `brand.key_art` |

### ⭐ 3D fighter textures (`textures`)

Eight **seamless, grayscale-ish, tileable** material maps — `tex.cloth`,
`tex.denim`, `tex.leather`, `tex.knit`, `tex.metal`, `tex.skin`, `tex.glove`,
`tex.hair`. They're mapped onto the procedural fighters' toon materials and
**multiply with each hero's existing color**, so the palette is unchanged — the
texture only adds surface detail (fabric weave, leather grain, metal panels…).

Which part of which hero uses which texture is defined ONCE in
[`game/js/skins.js`](../../game/js/skins.js) (`materialsFor(id)`), shared by both
`scene.js` (applies it) and `manifest.js` (tooling). Default:
`outfit→cloth, glove→glove, skin→skin, hair→hair`; e.g. Robot Rusty → metal all
over, Biker Butch → leather. Missing texture file ⇒ flat toon color (current look).

Wiring is in `scene.js` (`matTexture()` / `toon()` / `partWithOutline()` +
`refreshArt()` for the dome backdrop) and `assets.js` (object-format manifest
loader with `onReady`/cache-bust). All fail-safe and browser-only — the headless
balance/feature tools are untouched.

## 6. Refresh in the browser

Serve over http (not `file://`) so the loader can `fetch` the manifest:

```bash
cd game && python3 -m http.server 8137   # → http://localhost:8137
```

`manifest.json` carries a `generator.updatedAt` stamp that the loader appends as
`?v=…`, so regenerated art busts the browser cache automatically.
