---
name: procedural-audio
description: >-
  Add procedural sound and music to a web/mobile game with ZERO audio asset files — a Web Audio
  synth engine that generates SFX (tones + noise: taps, whooshes, impacts, pickups, win/lose, crowd
  ambience) and fully synthesized background music (a look-ahead scheduler with multiple tracks,
  ducking, and crossfade), all routed through one master bus so a single mute controls everything
  and a screen recorder can capture the audio. USE whenever a game needs sound effects or background
  music without shipping .mp3/.wav assets, when adding SFX to UI/actions, when adding adaptive BGM
  that changes by screen/intensity, when wiring a global mute or audio settings, or when you want
  the game's audio to land in recorded share clips. Bundles sound.js + music.js. Pairs with
  gamefeel-juice (audio is one of its three feedback channels) and web-game-foundation (haptics +
  recorder). Do NOT use for asset-based audio middleware or music composition with sample files.
---

# Procedural Audio (synth SFX + BGM, no asset files)

Sound and music **generated at runtime** by a Web Audio synth — nothing to download, no .mp3/.wav,
tiny footprint. Distilled from Slapstick's `sound.js` + `music.js`. Both share **one master bus**, so
the global mute, the ducking, and the recorder-tap all happen in one place.

## Interview first (AskUserQuestion)

Before wiring audio, ask with `AskUserQuestion`:
- **Tracks / moods** (multiSelect) — `Menu` · `Gameplay` · `Boss / intense` · `Win-lose stings`
- **SFX vibe** (single) — `Punchy arcade` · `Soft casual` · `Retro chip`
- **Haptics** (single) — `On (Taptic + vibrate fallback)` · `Off`

Use the answers to define `TRACKS` (which moods to synthesize) + the SFX palette character + whether
to wire the haptic vocabulary.

## Bundled files

- `scripts/sound.js` → `game/js/sound.js` — SFX synth: `tone()`/`noise()` primitives + a palette of
  named effects (whoosh, slap/impact, dodge, block, perfect, ko, charge, special, crowd ambience),
  UI-tap auto-listener, and **haptics** (Capacitor Taptic + `navigator.vibrate` fallback). Exports
  `audioBus()` (shared `ctx` + master gain) and `Sound.captureStream()` (for the recorder).
- `scripts/music.js` → `game/js/music.js` — BGM engine: a **look-ahead scheduler**
  (`setInterval`-based, immune to `rAF` throttling) that synthesizes multiple `TRACKS`, with
  per-track gain → lowpass → echo → master, plus crossfade + tempo-aware ducking.

## The shared bus (why it matters)

`music.js` imports `audioBus()` from `sound.js` so **all** audio goes through one master gain:

- One **mute toggle** controls SFX + music together.
- A **screen recorder** can tap the master (`Sound.captureStream()`) → recorded share clips include
  the music *and* the hits (see `social-viral`).
- **Ducking** the music under a big moment is one `setTargetAtTime` on the music gain.

## Per-game config (the glue you edit)

1. **SFX palette** — rename/add the named effects in `sound.js` to your game's actions. They're
   called manually (`Sound.slap()`, `Sound.pickup()`) — not tied to any combat event — so map them
   to whatever your game does. Vary pitch/magnitude per call (anti-fatigue; see `gamefeel-juice`).
2. **`TRACKS`** in `music.js` — define your tracks (`{ bpm, vol, gen(step, t) }`): a chord
   progression + bass/lead/drum pattern per track. Slapstick ships menu (circus oom-pah), battle
   (driving minor), boss (heavy power chords), survival (gallop). Add/rename per game and mood.
3. **UI-tap selectors** — `sound.js` auto-plays a tap blip + haptic on clickable elements via a
   delegated listener keyed on CSS classes/roles; point it at your UI's selectors.
4. **Haptic patterns** — the small vocab (`tap/primary/reward/select/toggle/back`) maps action
   *kinds* to buzzes; reuse across the game.

## Wiring

- Call `Music.play(name)` on screen change (`menu` for all meta screens, your gameplay track in
  play). Same name → no-op; different → fade-swap (~190ms).
- `Music.duck(sec, amt)` on big moments (Slapstick: KO 1.6s/0.22, finisher 2.2s/0.18).
- `Music.toggle()` / `Music.isOn` is an independent flag (`ss_music`) from the master mute — players
  can kill music but keep SFX.
- Autoplay: the AudioContext is locked until the first user gesture; the scheduler resyncs on
  `suspended → running`, so don't try to start audio before a tap.

## Ambience, anti-hiss & event SFX (recipes from Slapstick's audio pass)

- **Drive an ambient bed by an intensity (0..1), with a near-silent floor.** A crowd/room bed should
  sit *under* perception by default and swell on action — Slapstick targets
  `gain = 0.012 + clamp01(level) * 0.055` (base barely audible, max still subtle). Ramp it with
  `setTargetAtTime`, never snap.
- **For noise beds, use stacked lowpass, NOT bandpass.** A bandpass on filtered noise rings as a
  harsh "sssss" hiss — the #1 source of fatiguing ambience. Replace it with two parallel lowpass
  stages (a low "body" ~360Hz + a quieter "presence" ~640Hz at ~0.16 gain) for warmth without the
  whistle. (Slapstick's whole battle hiss was one stray bandpass.)
- **Scale event SFX by the streak/intensity that triggered them.** A reward/"perfect" sound should
  climb with the chain so momentum is *audible*: raise pitch by semitones — `freq * 2^(step/12)`,
  capped (~+6) — and lift the crowd reaction louder per step. Identical every time = flat.
- **Give the scene 1–2 signature voices.** A short event whistle (high sine ~1700→2650Hz with a
  ~24Hz vibrato LFO = "referee whistle") and a big roar (stacked sawtooth harmonics ~150/200/255/330Hz)
  read instantly as "stadium" and cost nothing to synthesize. Pick the 1–2 that define *your* world.
- **Make ducking + echo tempo-aware.** When you `duck(sec, amt)` on a big moment, also set the music
  echo/delay relative to the beat — `delayTime = (60 / bpm) * 0.75` — so the wash stays in time with
  whatever track is playing instead of smearing.

## Rules

- **Headless-safe:** `sound.js`/`music.js` are browser-only and imported by no node tool — keeps
  sims/tests headless. Don't import them from engine/data.
- **No bandpass on noise beds** (it hisses) — stacked lowpass instead; keep the ambient floor near
  silent and intensity-driven.
- **Look-ahead, not rAF:** the music scheduler must stay on `setInterval` bound to
  `ctx.currentTime` — `rAF` is throttled in background tabs and would stutter the music.
- **Respect mute for haptics too.**
- **Vary repeated sounds** (pitch jitter, magnitude by power) or they fatigue in seconds.

## Pairs with

`gamefeel-juice` (sound + haptic are 2 of its 3 feedback channels; couple them to the impact frame),
`web-game-foundation` (Capacitor haptics plugin + the recorder), `social-viral` (the recorder taps
this bus so clips have audio).
