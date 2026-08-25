---
name: social-viral
description: >-
  Viral / social-sharing features for a web game: record a gameplay moment (canvas + game audio) to
  a video clip, draw a branded brag/share card on a canvas, share both via the Web Share API (with
  PNG/MP4 download fallback + caption copy), and generate decodable challenge codes so a shared code
  re-creates the exact matchup for a friend. Fail-safe everywhere (unsupported → no-op, never blocks
  the game). USE whenever adding share / brag / "flex your win" features, recording a gameplay clip
  to share, a victory/score share card, Web Share integration, or invite/challenge codes. Bundles
  recorder.js (canvas+audio capture) + social.js (cards + share + challenge codec). NOTE: social.js
  is coupled to Slapstick branding/roster — extract the card template, data mapping, and challenge
  codec into per-game config before reuse. Pairs with procedural-audio (audio in the clip),
  web-game-foundation (recorder bus), and game-ui-ux (the share modal). Do NOT use for server-side
  social graphs or real-time multiplayer.
---

# Social & Viral

Turn a great moment into something a player shares. Three pieces: a **clip recorder**, a **brag
card**, and **challenge codes** — all browser-only and fail-safe. Distilled from Slapstick's
share-the-finisher feature.

## Interview first (AskUserQuestion)

Before building, ask with `AskUserQuestion`:
- **Features** (multiSelect) — `Clip recorder (video)` · `Brag / share card (image)` ·
  `Challenge codes`
- **Share method** (single) — `Web Share API (native sheet)` · `Download / copy fallback only`

Use the answers to pick which pieces to wire (recorder is drop-in; card + codec need the per-game
refactor below) and the share path.

## Bundled

- `scripts/recorder.js` → `game/js/recorder.js` — **GAME-AGNOSTIC, copy as-is.** Records a
  `<canvas>` via `captureStream(30)` + merges game audio (`Sound.captureStream()` from
  `procedural-audio`) into one video blob. Picks the best mime (mp4 → webm vp9/vp8); timeouts +
  iOS short-clip workaround; `stop()` returns `{blob, url, type, ext}`. Never throws → returns null
  if unsupported, so it can't block the game.
- `scripts/social.js` → `game/js/social.js` — the brag card (canvas draw) + Web Share + download
  fallback + the challenge codec. **Coupled to Slapstick** — see refactor note.

## Recorder (drop-in)

```js
Recorder.start(canvas, Sound.captureStream());   // just before the climax
const clip = await Recorder.stop();               // after the moment; clip.url is shareable/downloadable
```

Because the recorder taps the audio **master bus** (`procedural-audio`), the clip includes the music
*and* the SFX. Record only the highlight (a win/finisher), not the whole session.

## Brag card + sharing

- A canvas card (e.g. 9:16 story ratio): player + opponent + stat chips + a challenge code, drawn
  deterministically. Used as the share image and as the video poster/fallback.
- `share()` prefers `navigator.share` with the video file → falls back to sharing the image → falls
  back to downloading the file + copying a caption. Always lands somewhere.

## Challenge codes

`encodeChallenge()` / `decodeChallenge()` pack the matchup (e.g. two roster indices + a checksum)
into a short shareable code; entering a friend's code re-creates the exact matchup. Decodable client-
side, no server. (Optionally post to `online-backend` so friends see who challenged them.)

## ⚠️ Refactor before reuse (social.js is coupled)

`recorder.js` is generic. `social.js` hardcodes Slapstick branding, roster, and the codec. To reuse,
extract three things into per-game config:

1. **Card template** — title/footer/fonts/colors/layout → a config object.
2. **Data mapping** — `rarity→color`, `league→badge`, which stats to show → callbacks.
3. **Challenge codec** — the index scheme depends on roster size/identity → make it pluggable.

Keep the **share/download abstraction** and **recorder** as the reusable core.

## Rules

- **Fail-safe always.** Unsupported recording/share → no-op + null, never an exception. The game must
  stay playable.
- **One audio bus.** The recorder only gets audio if SFX+music share the master bus
  (`procedural-audio`).
- **Record the highlight only** — short clips share better and dodge iOS short-clip quirks.
- **Tune the recorder DOWN at the peak — the clip is ephemeral, the framerate isn't.** Video encoding
  competes with rendering for CPU/GPU, and you record exactly the most FX-heavy moment (the KO /
  finisher), so a full-rate/high-bitrate encode starves the render and drops frames at the worst time.
  Capture at ~**24fps + a moderate bitrate** (Slapstick: 24fps / ~3.5 Mbps) — still crisp for a social
  clip, ~40% less encode load, smooth gameplay during the climax. Enforce a min clip duration
  (~1.2s) so iOS/Safari flush a keyframe + data before the share fires.

## Pairs with

`procedural-audio` (clip audio via the shared bus), `web-game-foundation` (recorder + the share
modal mount), `game-ui-ux` (the share modal + brag card style), `online-backend` (challenge posts so
friends see them).
