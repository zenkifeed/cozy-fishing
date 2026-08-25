'use strict';
/* ============================================================
   ASSET MANIFEST — the single source of truth for WHICH art the
   game needs and WHAT prompt generates each piece.

   *** THIS IS THE ONE FILE YOU CUSTOMISE PER GAME. ***
   gemini.js / generate.js / cutout.js / optimize.js / spritesheet.js
   are game-agnostic and consume whatever this file exports.

   The winning move: derive the spec list PROGRAMMATICALLY from your
   game-data module (the same data.js that drives gameplay/balance), so
   the art roster can never drift from the actual game content. Add a
   hero to data.js and its sprite spec appears here automatically.

   Each spec: { id, category, file, aspect, prompt, blend? }
     id       — stable unique key (also usable with `generate.js --id`)
     category — for `generate.js --only <cat>` filtering
     file     — path under the assets output dir (e.g. heroes/knight.png)
     aspect   — Gemini aspect ratio: "1:1" "3:4" "9:16" "16:9" "4:1" ...
     prompt   — full text prompt sent to the model
     blend    — (optional) 'add' for FX drawn on black for additive blending,
                'normal' for sprites that need a transparent cut-out
   ============================================================ */

const path = require('node:path');

// Point this at your game's data module so the roster stays in sync.
// Replace with your real path; the file just needs to export the arrays you loop over below.
const DATA = require(path.join(__dirname, '..', '..', 'game', 'js', 'data.js'));

/* ---- Shared style preambles — EDIT THESE to lock your game's art identity ----
   Generating a whole category together with one consistent style string is what
   makes the pack look like a coherent set instead of 50 unrelated images. */

// Icons / character sprites: a single subject on a flat pale background so
// cutout.js can flood-fill it transparent with no ML matting model.
const STYLE_ICON = [
  '2D mobile game asset in a clean modern <YOUR STYLE HERE> art style',
  'bold confident dark outlines with minimal interior linework',
  'soft pastel color palette, gentle cel shading and smooth gradients',
  'single subject, centered, fully in frame with generous padding',
  'flat solid pale neutral studio background for easy cut-out',
  'crisp vector-like edges, high clarity, polished game-icon quality',
  'no text, no letters, no numbers, no watermark, no UI chrome, no border frame',
].join(', ');

// Full scenes / backgrounds: atmospheric, no subject (stays opaque, no cutout).
const STYLE_SCENE = [
  '2D mobile game background art in a soft <YOUR STYLE HERE> style',
  'pastel palette, gentle gradients, layered parallax depth, clean shapes',
  'no characters, no text, no watermark, no UI elements',
].join(', ');

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

/* ---- Builder: one loop per content category, derived from DATA ----
   The blocks below are EXAMPLES. Keep the ones that map to your game, delete
   the rest, and add your own. The pattern is always the same:
   loop over a data array -> push one spec with a templated prompt. */
function buildManifest() {
  const items = [];
  const add = (s) => items.push(s);

  // --- Characters / heroes (3:4 portrait works well for full-body) ---
  for (const h of (DATA.HEROES || [])) {
    add({
      id: `hero.${h.key}`, category: 'heroes', file: `heroes/${h.key}.png`, aspect: '3:4',
      prompt: `${STYLE_ICON}. A full-body character named "${h.name}", dynamic confident action pose, ${h.desc || 'a determined hero'}. Signature color ${h.color || '#cccccc'}.`,
    });
  }

  // --- Enemies / bosses (1:1) ---
  for (const e of (DATA.ENEMIES || [])) {
    add({
      id: `enemy.${slug(e.name)}`, category: 'enemies', file: `enemies/${slug(e.name)}.png`, aspect: '1:1',
      prompt: `${STYLE_ICON}. A combat enemy creature: ${e.desc || e.name}. Menacing but stylized.`,
    });
  }

  // --- Item / equipment icons (1:1) ---
  for (const it of (DATA.ITEMS || [])) {
    add({
      id: `item.${it.key}`, category: 'equipment', file: `equipment/${it.key}.png`, aspect: '1:1',
      prompt: `${STYLE_ICON}. A fantasy RPG inventory item icon: ${it.desc || it.name}, metallic with a subtle magical glint, three-quarter view, floating with no ground.`,
    });
  }

  // --- Currency icons (1:1) ---
  for (const c of (DATA.CURRENCIES || [])) {
    add({
      id: `currency.${c.key}`, category: 'currencies', file: `currencies/${c.key}.png`, aspect: '1:1',
      prompt: `${STYLE_ICON}. A shiny collectible game currency icon: ${c.desc || c.name}. Glossy, readable at small sizes.`,
    });
  }

  // --- Backgrounds / scenes (9:16 portrait phone, or 16:9 landscape) ---
  for (const lvl of (DATA.LEVELS || [])) {
    add({
      id: `bg.${slug(lvl.name)}`, category: 'backgrounds', file: `backgrounds/${slug(lvl.name)}.png`, aspect: '9:16',
      prompt: `${STYLE_SCENE}. A vertical scene for "${lvl.name}": ${lvl.mood || 'a fantasy setting'}. Empty central space for gameplay.`,
    });
  }

  // --- FX / particle textures (1:1). 'add' = drawn on solid black for additive
  //     blending (glows/sparks need NO alpha); 'normal' = needs a real cutout. ---
  const FX = [
    ['spark', 'add', 'a bright glowing ember spark streak, white-hot core fading to warm orange'],
    ['glow',  'add', 'a soft circular radial light glow, white center fading smoothly to nothing'],
    ['impact','add', 'a sharp four-point impact flash star (anime hit spark), bright white-yellow'],
    ['coin',  'normal', 'a shiny gold coin at a three-quarter angle, glossy highlight'],
    ['smoke', 'normal', 'a soft fluffy puff of grey smoke'],
  ];
  for (const [key, blend, desc] of FX) {
    const prompt = blend === 'add'
      ? `VFX game sprite on a PURE SOLID BLACK (#000000) background, designed for additive blending. Subject: ${desc}. Bright emissive glowing colors with strong contrast against the black and a soft bloom. Centered, filling most of the frame, nothing else. No text, no grid, no border.`
      : `${STYLE_ICON}. A single small game particle: ${desc}. Simple and readable at tiny sizes.`;
    add({ id: `fx.${key}`, category: 'fx', file: `fx/${key}.png`, aspect: '1:1', blend, prompt });
  }

  // --- Brand: app icon / logo / splash ---
  add({ id: 'brand.app_icon', category: 'brand', file: 'brand/app_icon.png', aspect: '1:1',
    prompt: `${STYLE_ICON.replace('flat solid pale neutral studio background for easy cut-out, ', '')}. A bold mobile-game app icon for "<GAME NAME>", dynamic, eye-catching, fills the frame with a vibrant gradient background. Iconic and simple.` });

  return items;
}

const ALL = buildManifest();
const CATEGORIES = [...new Set(ALL.map((s) => s.category))];

module.exports = { buildManifest, manifest: ALL, CATEGORIES, STYLE_ICON, STYLE_SCENE };
