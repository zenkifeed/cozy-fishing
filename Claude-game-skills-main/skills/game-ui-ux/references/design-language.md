# Pillar 1 — Design language

The visual DNA: flat-comic ("Supercell look"), chunky sticker shadows, a tight accent palette,
rarity frames, and a flat icon set. Lift from `style.reference.css`; re-skin the accents per game.

## Tokens

```css
:root{
  --ink:#16060b; --maroon:#3a0c1c;
  --slap:#ff3b30; --pow:#ffcb1f; --blush:#ff7a9c; --mint:#7cff9b; --cream:#fff3e2;
  --shadow:0 5px 0 var(--ink); --shadow-lg:0 7px 0 var(--ink);
}
```

- **Outline + hard shadow = the whole look.** Heavy `--ink` outline + `--shadow` (offset, **zero
  blur**) on cards/buttons reads as a comic sticker, not flat web. Keep this system; change only the
  accents to re-brand.
- **Accents:** one hot primary (`--slap` red), one gold "reward/POW" (`--pow`), supporting
  blush/mint, warm `--cream` surface, near-black `--ink`. 5 colors is enough; resist a rainbow.
- **Type:** heavy rounded display for headers (POW energy), legible sans for body. All-caps short
  labels for buttons.

## Art direction (the prompt clauses that keep art on-style)

When generating art (`art-gen-2d`) every prompt must carry these or it drifts to RPG airbrush:

- **DO:** "Supercell Brawl Stars / Clash Royale", "flat cel, only 1–2 tone steps", "heavy ink
  outline", "clean crisp vector-like linework", "bold flat color blocking ('đánh khối')".
- **DON'T:** "soft gradients", "rim light", "glossy", "glow", "airbrush", "photoreal", "magical
  glint / gem accents / skull / fantasy weapon" (these produced loot-fantasy / RPG drift).
- **Comic splash variant:** for splash/bundle/event art add "COMIC BOOK, halftone, POW/BAM burst,
  humorous parody" — bolder, full-bleed.
- **Chibi proportions** for characters: head ~1/3 body, exaggerated hands/props.

## Rarity frames

`.rar-frame` + `.rar-badge` + per-tier classes (`.rar-epic`, `.rar-legendary`, …). A rarity is a
**frame + color + label**, applied consistently to hero cards, item cards, and reward reveals.
Define a `RARITY` map (`{ key: {color, name} }`) in data and render the frame from it everywhere —
never hardcode a rarity color at a call site.

## Icons — one flat family, drawn as SVG path (default)

- **Default: draw every UI icon as inline SVG `<path>`.** Not emoji, not PNG. A small set of
  hand-authored `<path>` glyphs (stat/currency/nav/section) is the baseline icon set — crisp at any
  size, zero network/asset load, and re-skins for free because the path inherits `currentColor`.
  SVG paths match the flat-comic DNA: heavy ink outline (`stroke:var(--ink)`), 1–2 flat fills, no
  gradients.
- Keep one **icon registry** — a `{ key: '<svg viewBox…><path d="…"/></svg>' }` map — and an
  `iconify(str)` helper that maps currency/stat/section labels → the inline SVG. Render the SVG
  inline (so CSS can recolor/size it), don't reach for an `<img>`. Keep flavor emoji (🦍🐉) out of
  the registry so they pass through unchanged.
- **PNG/generated art is an optional upgrade, not the baseline.** The UI is fully styled from SVG
  paths alone; when `art-gen-2d` art loads you may inject a generated PNG over an icon by id (later
  style wins) for a richer look. Nothing blocks on art — the SVG is the source of truth.
- Author SVG paths on a single `viewBox` (e.g. `0 0 24 24`), keep them simple (a handful of paths),
  and style via classes (`fill`/`stroke`/`currentColor`) rather than baking colors into the `d`.

## Information hierarchy & space economy

Distilled from the Slapstick chest-row + equipment redesigns ("icon TO NỔI BẬT", "dồn nhãn xuống
đáy"): **the main thing on a cell must be big; everything else gets out of its way.**

- **One hero element per cell, drawn large.** A chest slot is a big chest glyph (`.cs-ic` at
  `2.8rem`); an item/equipment cell is a big item icon on a rarity ground. The icon IS the star of
  the screen — not a thumbnail next to a wall of text. If you can't tell what a cell is from across
  the room, the icon is too small.
- **Labels are small and pinned, not stacked.** Push the name/timer/count to a corner or the
  **bottom** of the cell (`.cs-badge{position:absolute;bottom:2px}`), as a compact chip — don't let a
  two-line label shove the icon down to half size. Meaning the player needs at a glance (rarity,
  ready/locked state, "+N" level) is carried by **frame color + a tiny badge**, not a sentence.
- **Kill dead space.** Empty middle in a panel = the content isn't big enough. Reclaim it: enlarge
  the hero element, or split the screen so the scrollable list always shows ~2–3 full rows (the
  equipment screen splits "hero + worn slots" on top / "scrollable inventory" below for exactly this).
  Demote secondary UI (a power bar becomes a thin strip; two stacked action bars collapse to one row)
  to give the primary content room.
- **Scale the hero element *down* on small screens — keep it the hero.** Use a height media query
  (`@media (max-height:680px){ .chest-slot{min-height:66px} .cs-ic{font-size:2.4rem} }`) so it stays
  big-and-prominent on tall phones and merely *smaller* on short ones — never let the default size
  collapse to a thumbnail to "make everything fit".
- **Detail lives in a tap, not in the cell.** Don't cram stats/sub-stats/internals into a grid cell.
  Keep the cell to icon + rarity + state; **tap → popup** for full detail and actions (Slapstick
  moved equip/merge/recycle into the item popup so the grid stays clean and the icons stay big).
- **Frameless > framed when the icon is the content.** For nav/rail/flank icon buttons, dropping the
  square frame (background gradient + border + box-shadow) and enlarging the glyph (`~1.7rem →
  ~2.9rem`) with a `filter:drop-shadow(0 3px 4px rgba(0,0,0,.6))` reads bigger and cleaner than a
  small glyph in a chip. Re-anchor any count badge to the glyph's corner after removing the frame.

## Avatars & portraits (handling generated/photographic art)

When you swap an emoji/SVG avatar for a generated portrait PNG, frame it deliberately or it crops or
distorts:

- **Fixed-size avatar → `object-fit:contain`** (fit the whole subject, never squash): e.g.
  `width:auto; height:60px; max-width:100%; object-fit:contain; margin:0 auto`. Use when the full
  figure must read undistorted (HUD avatar, profile).
- **Crop-to-fill panel → `object-fit:cover` + `object-position:center top`** to keep the *face* when
  you only have room for the upper body (versus plates, banners). `cover` fills the box, `center top`
  biases the crop to the head so it never cuts the face off.
- The bug this fixes: a raw `<img>` with width+height set stretches a square portrait into the box —
  always set `object-fit` (and for crops, `object-position`) on any portrait container.

## Re-skinning checklist for a new game

1. Pick 5 accents; keep `--ink` + `--shadow` system.
2. Swap the rarity palette + labels.
3. Keep the SVG-path icon registry — it re-skins for free via `currentColor`; only the accent CSS
   changes. (Optionally regenerate PNG art with the new accents + same flat-comic clauses.)
4. Keep the chunky-shadow buttons/cards — that's the brand-agnostic part of the feel.
