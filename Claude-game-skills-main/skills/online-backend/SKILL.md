---
name: online-backend
description: >-
  A lightweight, zero-dependency online backend + offline-first client for a casual game: a Node
  built-in-http server (no npm) exposing global + nearby leaderboards, clan/guild membership,
  shareable challenges, and save-state sync, paired with a client that is offline-first (every call
  times out / try-catches → null → local fallback, so the game NEVER blocks on the network). Great
  for prototypes that want real global boards and guilds without standing up a real backend. USE
  whenever adding a global/online leaderboard, clans/guilds, async challenges between players,
  cloud save sync, or any "make it social/online" layer for a prototype. Bundles server.mjs +
  client_sim.mjs + net.js. NOTE: prototype-grade — no auth, scores trusted from the client; needs a
  server-authoritative rewrite before production. Pairs with liveops-retention (real rivals board)
  and social-viral (challenge posts). Do NOT use for production-grade authed backends or real-time
  multiplayer netcode.
---

# Online Backend (zero-dep server + offline-first client)

Add real online features to a prototype without a backend stack: a tiny Node server (built-ins only)
+ a client that degrades gracefully so the game is always playable, online or off. Distilled from
Slapstick's backend prototype.

## Interview first (AskUserQuestion)

Before building, ask with `AskUserQuestion`:
- **Features** (multiSelect) — `Global leaderboard` · `Clans / guilds` · `Async challenges` ·
  `Cloud save sync`
- **Stage** (single) — `Prototype (no-auth, OK for soft-launch)` · `Plan for production (note
  server-authoritative rewrite)`

Use the answers to pick which endpoints to expose and to flag the auth/DB work needed before
production.

## Bundled

- `scripts/server.mjs` → `tools/server/server.mjs` — **zero-dependency** server (only Node `http` +
  `fs`; no npm). Imports the game's `data.js` to validate against the same source of truth. Atomic
  JSON file store (`db.json`), auto-seeds demo rivals/clans. Endpoints (all under `/api/`):
  - `health`, `state` (save sync GET/POST)
  - `leaderboard` (global + nearby), `survival/leaderboard`
  - `challenge` (POST a brag / GET a friend's challenge)
  - `clans`, `clan/leaderboard`, `clan` (get), `clan/create|join|leave|contribute`
- `scripts/net.js` → `game/js/net.js` — the **offline-first** client: every request has a timeout +
  try/catch → returns `null` on any failure → the game falls back to local data. **Never blocks.**
- `scripts/client_sim.mjs` — an integration test that drives the **real** `net.js` client against the
  **real** server with two simulated players (shared board, cross-challenges, same clan).

## The offline-first contract

This is the whole design point: `net.js` is browser-only and **never throws, never hangs**. On
timeout/error/offline it returns `null` and the caller uses the local value. So:

- The game works fully offline (local boards, local clan).
- When online, calls upgrade the experience (🌍 global board, real guild membership, friends' brags).
- `engine.js` does **not** import `net.js` → node tools/sims stay headless and clean.

## Endpoints are generic

`leaderboard / clan / challenge / state` aren't Slapstick-specific — they're the standard casual-game
social primitives. Re-point them at your data shape and you have global boards + guilds + async
challenges.

## Per-game config

1. Define your save/state shape + what the leaderboard ranks.
2. Keep validation reading your `data.js` (single source of truth).
3. Decide clan size/roles + challenge payload.
4. Run `client_sim.mjs` to verify the client↔server loop.

## ⚠️ Prototype limits (must read before production)

- **No auth.** Anyone can call any endpoint.
- **Scores are trusted from the client** (clamped only). A real product needs **server-authoritative**
  validation + a real DB + accounts before launch. This skill gets you real online features for a
  prototype/soft-launch, not a shippable backend.

## Rules

- **Client never blocks.** Keep every `net.js` call timeout-wrapped → null → local fallback.
- **Don't import net from engine.** Browser-only client; keeps sims/tests headless.
- **Same source of truth.** Server validates against the game's `data.js`.

## Pairs with

`liveops-retention` (swap the local daily rivals board for a real global one), `social-viral`
(challenge codes become real posts friends can see), `web-game-foundation` (save sync on the offline
catch-up).
