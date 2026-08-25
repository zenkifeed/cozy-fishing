# 🎮 Game Skills — a reusable toolkit for building web/mobile games with Claude

A suite of **22 Claude Code skills** for going from a game idea to a shippable, monetized web/mobile
game — extracted and generalized from the Slapstick project so every new game reuses the same
battle-tested pieces.

The philosophy: **one infrastructure backbone + many small opt-in feature skills + cross-cutting
design skills**, all organized as **Feature-Sliced Design** slices. Each skill does one thing, has a
`SKILL.md` plus bundled reference code, and **interviews you first** (via choices/checkboxes) before
doing work.

## The two wizards (start here)

```
/voodoo-idea-research → interview → research toys + PC rules → scored concept board + one-pager  ← the idea
      │
      ▼  (the winning concept-brief feeds gdd-builder)
/gdd-builder    → interview → game design (data/*.json + GDD.html)   ← the source of truth
      │
      ▼  (game-builder REQUIRES a GDD first)
/game-builder   → interview (art/audio/target) → assembles the foundation + the feature
                  skills your GDD contains into a Feature-Sliced Design project → runnable game
```

- **`voodoo-idea-research`** — front-of-funnel ideation. Combines a proven mobile **toy** + a
  competitive PC **rule-set**, scores candidates on the "iconic" 4-lens test, and hands one vetted
  concept to `gdd-builder`.
- **`game-builder`** — the wizard. Asks what you want, then orchestrates the skills below. Always
  needs a GDD first (runs `gdd-builder` if none exists).
- **`gdd-builder`** — interview-driven game-design-document pipeline (data → normalize → audit → HTML/md).

## The catalog

**Ideation (front of funnel)**
- `voodoo-idea-research` — research toys + competitive PC rules → fuse into scored concepts (Toy ×
  Rules, the "iconic" 4-lens test, soft-launch metric bar) → a ranked board + one-pager for `gdd-builder`

**Meta / orchestration**
- `game-builder` — interactive wizard that assembles a game from the skills below
- `fsd-game-architecture` — Feature-Sliced Design layout + import rules + skill→slice map

**Foundation (the backbone every game reuses)**
- `web-game-foundation` — no-build vanilla scaffold → web/PWA → Capacitor (Android/iOS) → tracking
  (AppsFlyer + Firebase) → monetization (AppLovin ads + IAP + bundles). One config hub: `monetize.js`.

**Cross-cutting design**
- `game-ui-ux` — flat-comic ("Supercell look") design system + component recipes + a **mandatory
  requirements gate** (required screens, folder structure, bouncy-feel/easing floor, UX hygiene)
- `localize` — i18n runtime: auto-detect device language on first launch + manual switch in Settings,
  45 LTR languages (Arabic/RTL excluded), plural/number/date formatting, per-language JSON strings
- `gamefeel-juice` — the juice toolbox: 3-channel feedback, impact-frame timing, shake/hit-stop/
  squash, camera, audio-haptic coupling
- `tutorial-for-game` — FTUE / onboarding: welcome card, forced play-gate (dim + hand-point),
  first-session hand-holding, keyed coach-mark spotlights, persistent-state tutorials, rookie quests

**Feature systems (opt-in, one slice each)**
- `hero-roster` · `stat-upgrade` · `equipment-gear` · `lootbox-gacha` — progression
- `liveops-retention` · `matchmaking` · `social-viral` · `online-backend` — liveops & social
- `replayability-modes` — mutator/affix library + roguelite run + draft/ban + boss phases + loadout
  (depth & variety from the match's *variables*, reusing the engine)
- `art-gen-2d` (Gemini / nano banana 2) · `char-3d-meshy` · `char-3d-tripo` · `vfx-import` — assets
- `procedural-audio` — synth SFX + BGM (no asset files)
- `balance-sim` — Monte-Carlo balance verification + CI gate
- `gdd-builder` — the design pipeline

## Design / coupling notes

- **Battle-specific code is deliberately excluded** — the combat engine, camera director, and
  in-battle gamefeel implementation stay in the source game. These skills are the reusable layers.
- **`social-viral`** bundles a drop-in `recorder.js` but its `social.js` (brag card + challenge
  codec) is coupled to the source game — refactor per its SKILL.md before reuse.
- **`char-3d-tripo`** is a build-from-scratch recipe (mirrors `char-3d-meshy`); no Tripo client is
  bundled yet.

## ⚠️ Replace the placeholders before shipping

The bundled templates carry **placeholder** keys/ids (`YOUR_APPLOVIN_SDK_KEY`,
`YOUR_APPSFLYER_DEV_KEY`, `com.yourco.yourgame.*`, `.env.example`). All real keys have been scrubbed.
Provide your own (in `.env` / `monetize.js`) and **never commit production keys**.

## Install

These are personal Claude Code skills. Link them into your skills directory:

```bash
./install.sh            # symlinks skills/* into ~/.claude/skills/
# or copy instead of symlink:
cp -R skills/* ~/.claude/skills/
```

Then invoke any with `/<skill-name>` (e.g. `/game-builder`, `/web-game-foundation`).

## Provenance

Extracted from the **Slapstick** game (a turn-based slap-duel for mobile/web). The patterns are
generalized; the Slapstick references in the docs are the proof-of-technique, not requirements.

🤖 Authored with [Claude Code](https://claude.com/claude-code).
