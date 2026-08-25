---
name: voodoo-idea-research
description: >-
  Research and generate game-idea concepts with the Midcore Prototyping method (Toy × Rules): start
  from a PROVEN popular mobile TOY plus a competitive PC RULE-set simplified for mobile, fuse them
  into candidate concepts, give each 2–3 strategic pillars, then score every candidate against the
  "iconic" 4-lens test (Mass-market / Unique / Competitive / Monetizable), the fun-to-play-hard-to-
  master sweet spot, and soft-launch metric targets (CPI ≤ $1.5, D7 > 20%, D14 > 15%, ~30-min
  sessions, 60–80% win-rate). Outputs a ranked concept board (HTML) + a recommended one-pager brief
  that feeds straight into gdd-builder. USE whenever the user wants to research, brainstorm, ideate,
  or find references for a NEW game concept, combine a toy and a ruleset, evaluate/score whether an
  idea is "iconic"/marketable/competitive, decide what midcore or PvP game to build next, or turn a
  vague pitch into a vetted, pillared concept. Do NOT use to write the full GDD (that's gdd-builder),
  to scaffold/assemble the game project (game-builder), or for non-ideation game tasks.
---

# Voodoo Idea Research

A **front-of-funnel ideation engine** for inventing the *next* game — the step *before* a GDD. It
turns "what should we build?" into a small set of **vetted, scored concepts**, each anchored to
things that already work, using the **Midcore Prototyping** method: combine a **proven mobile toy**
with a **competitive PC rule-set** and bend the result toward an *iconic*, marketable, monetizable
PvP game.

The method comes from the *Midcore Prototyping Guidelines* deck. Its one-line thesis:

> **Don't rely on luck — beat it. Iconic midcore games are multiplayer; PvP Battle is how we win.**
> North Star: **Clash Royale**. *Don't copy the gameplay — replicate the feeling:* learn by
> playing, fight with friends, easy to play, hard to master.

This file is the operating manual. The full distilled playbook (rationale, reference tables, the toy
library, worked combos, the sweet-spot model, MVP scope, marketability) lives in
[`references/framework.md`](references/framework.md) — read it when you need depth. A concept-board
builder is in [`scripts/build_board.py`](scripts/build_board.py); a one-pager template is in
[`templates/concept-brief.md`](templates/concept-brief.md).

## Output language — default **Vietnamese**

Per this repo's convention (see `gdd-builder`), write **all human-facing prose in Vietnamese** by
default: research notes, concept briefs, the inline text in the HTML board, and your summaries. Keep
everything **machine-readable in English** so it stays portable: JSON keys, `id`s, enum values,
file/field names, and metric labels. When you fan out research sub-agents, **tell them to write
prose in Vietnamese**. The user can override the language at any time — honor it.

## Core philosophy (internalize this first)

1. **Anchor every idea to a proven thing.** You are not inventing from a blank page. A great concept =
   a **Toy** people already love to touch on a phone (huge downloads, satisfying feel) **+** a **Rule**
   that already proved deep competition somewhere (usually a PC/competitive game or its community mod).
   `Unique = Toy + Rules`. Don't invent the rules — *mobilize* them.
2. **On mobile, out-smart beats out-click.** Competition must come from **decisions, not dexterity**.
   Simplify the PC rules until skill is "read the board, pick the right play 1–2 turns ahead" — never
   twitch execution. (3 lanes → 2 lanes; teams & roles → 1v1 auto-path; APM → elixir/tempo.)
3. **Aim for *iconic*, score for it.** Every candidate is judged on four lenses — **Mass-market,
   Unique, Competitive, Monetizable** — plus the **fun-to-play / hard-to-master sweet spot**. A
   concept that misses a lens is a concept to fix or drop, *before* anyone writes a GDD.
4. **Marketable in 2 seconds or it doesn't spread.** "All your friends won't shut up about this
   game." If you can't show why it's fun in ~2 seconds of real gameplay, it won't go viral — design
   the *first-impression* into the concept, not after.
5. **Cheap to be wrong here.** This whole skill produces *notes + a scored board + a one-pager*, not
   code. Generate several candidates, kill the weak ones on paper, and hand exactly one forward.

## The equations (the hit-game recipe)

```
HIT  =  Unique  ×  Competitive  ×  Mass-market  ×  Monetizable
Unique       = Toy (popular mobile feel)        + Rules (competitive depth, simplified from PC)
Competitive  = Multiple playstyles              + Skill from decisions (not dexterity)
Mass-market  = Unique concept + Fun             + Marketable gameplay (clear in <3s)
Monetizable  = Deckbuilding (many units to win) + Desirable (visible power, iconic feel)
```

> **Default lens = midcore F2P PvP** (the deck's whole point). The *framework* (Toy+Rules, the sweet
> spot, the 4-lens test, marketability) generalizes to other models too — if the user wants a
> non-PvP or non-midcore game, keep the method and relax the PvP/deckbuilding defaults.

## Step 0 — Interview the brief FIRST (use AskUserQuestion)

Before researching, **interview with `AskUserQuestion`** to fix the starting point and scope. If the
user already gave a toy, a reference game, or a pitch, **infer what you can and only ask the gaps**.

**Round 1 (one call, up to 4 questions):**
1. **Starting point** (single): `Tôi có một TOY / cảm giác cốt lõi` · `Tôi có một game PC/đấu trí muốn port`
   · `Tôi có thể loại / thị trường mục tiêu` · `Trống — brainstorm từ đầu`
2. **Mô hình & nền tảng** (single): `F2P mobile midcore PvP (mặc định)` · `Casual / hybrid-casual` ·
   `Co-op / PvE` · `Khác (sẽ nêu)`
3. **Số concept muốn khám phá** (single): `1 — đào thật sâu` · `3 — so sánh (khuyến nghị)` · `5+ — quét rộng`
4. **Ngôn ngữ output** (single): `Tiếng Việt (mặc định)` · `English` · `Song ngữ`

**Round 2 (one call — skip if already answered):**
5. **Ràng buộc sản xuất** (multiSelect): `Prototype ~1 tháng` · `Team nhỏ / ít art` · `Muốn 3D` · `Không giới hạn`
6. **Game tham chiếu để neo** (single): `Có — sẽ nêu tên (anchor research)` · `Không — để skill đề xuất`

Use the answers to set: the **seed** (toy-first vs rules-first vs genre-first vs blank), the model
lens (PvP default vs relaxed), how many candidates to carry through scoring, the output language, and
which reference games to anchor Phase 1–2. Then run the pipeline.

## Pipeline

```
[Interview] → [Research mobile TOYS] → [Research PC/competitive RULES] → [Combine → candidates]
   → [Sweet-spot + strategic pillars] → [Score: iconic 4-lens + metric fit] → [Board + one-pager → gdd-builder]
```

## Standard file layout

Create this in the project (or a `ideas/` subfolder of an existing game):

```
ideas/
├── research.md          # Vietnamese: toy findings + PC-rule findings + competitor notes (with sources)
├── candidates.json      # SOURCE OF TRUTH: every candidate concept, its toy/rules, pillars, scores
├── board.html           # generated comparison board (ranked cards + 4-lens radar/bars) — humans read this
├── concept-brief.md     # the ONE recommended concept, one-pager (from templates/concept-brief.md)
└── (handoff) → gdd-builder consumes concept-brief.md as its concept/pitch input
```

## The phases

Work in order; skip what the interview already settled. For "1 — đào sâu", still generate ≥3
candidates internally so the winner is *chosen*, not assumed — then deep-dive the winner.

### Phase 1 — Research the mobile TOY (proven feel + mass appeal)
Pick the **toy**: a mechanic players already love to touch on a phone, with proven huge downloads and
a satisfying, watchable core (slingshot, shooter, crowd-growth, snake, cut, hill-racing, stacking,
ragdoll…). **WebSearch / WebFetch** to confirm the toy's real download scale, why it feels good, and
its retention drivers; don't assert numbers from memory. Anchor to the **toy library** table in
`references/framework.md`. Output: 1–2 toy candidates with a one-line "why it's a great toy".

### Phase 2 — Research the competitive RULES (PC depth, simplified)
Pick the **rules**: 1) a leading **competitive game** (often PC), 2) a specific **game mode** (official
*or* a community mod — DotA was a Warcraft III mod), 3) the **core strategic principles to keep** when
you simplify for mobile. **Research the real systems** (don't invent what you could confirm). The
simplification test: *reduce actions-per-minute; keep the decisions.* Capture the explicit
PC→mobile reductions (lanes, roles, resources, controls) in `research.md`.

### Phase 3 — Combine into candidate concepts (Toy × Rules)
Cross the toys with the rule-sets into **N candidate concepts**, each a one-line pitch in the deck's
form: `"<Name> = <Toy> + <Rules>"`. Use the worked combos as patterns:
`Castle Clashers = Tank-Stars slingshot + Worms squad-destroy`,
`Hex Warrior = Flip-the-tile + RTS`, `Draft Showdown = tap-to-draft + Autochess`,
`Rocket League = racing/driving + football`. For each candidate fill `toy`, `rules`,
`pitch`, and a 2-second **first-impression** ("what the marketing GIF shows"). Write them to
`candidates.json`.

### Phase 4 — Strategic pillars + the sweet spot (depth design)
For the lead candidate(s): pick **2–3 strategic pillars** (e.g. Clash Royale = *elixir management ·
push-a-lane · timing & placement*); **every unit/mechanic must express ≥1 pillar** — list a starter
roster and tag each with its pillar(s). Then place the concept on the **options sweet spot**: too few
options = a corridor with no counter-play / one dominant strategy; too many = players overwhelmed,
luck beats skill; **sweet spot = 3–4 readable plays, outcome legible 1–2 turns ahead, multiple
viable strategies.** Record the verdict in `candidates.json` and fix or flag misses.

### Phase 5 — Score: the iconic 4-lens + metric fit (the gate)
Score **every** candidate 0–5 on the four lenses and on the sweet spot, with a one-line justification each:
- **Mass-market** — does it break through store noise? Eye-catching, intuitive, constant feedback.
- **Unique** — is the rule & fun obvious in **under 3 seconds** to *anyone*?
- **Competitive** — can players build **diverse playstyles** and **long-term mastery**?
- **Monetizable** — is the **progression worth paying for**? Visible power, many units, iconic feel.
- **Sweet spot** — fun-to-play yet hard-to-master (readable, not a corridor, not chaos).

Then check **metric plausibility** against the soft-launch targets (CPI ≤ $1.5, D7 > 20%, D14 > 15%,
avg daily ≥ ~30 min, win-rate 60–80%, goal D30 > 20% after a year). Rank candidates by total + the
hard veto: **a 0 on any lens is a kill, not an average-down.** Be honest — these are first-pass
judgments, not validated metrics.

### Phase 6 — Build the board + the winning one-pager (handoff)
Run `scripts/build_board.py ideas/candidates.json → ideas/board.html` for a ranked, scored
comparison board. Then write the single recommended concept as `ideas/concept-brief.md` from
[`templates/concept-brief.md`](templates/concept-brief.md): toy, rules, the combo, the 2-second hook,
2–3 pillars + starter roster, the 4-lens scores, the **v1 MVP scope**, the **4 marketability beats**,
and the soft-launch targets. This one-pager **is the input to `gdd-builder`** — say so explicitly and
offer to run it.

## Reusable patterns

### A. Research sub-agent spec (toys / PC-rules / competitors — run in parallel)
```
You are researching for game ideation. Task: [find proven mobile toys in genre X | analyze PC game Y's
mode Z and its simplify-for-mobile path | survey top-grossing midcore competitors].
USE WebSearch/WebFetch. Confirm real download scale / real systems — DO NOT assert from memory; cite sources.
=== RETURN (Vietnamese prose, English tokens) ===
- 3–6 findings, each: name · why it works · the ONE transferable mechanic/feeling · a source URL.
- For PC-rules: list the explicit PC→mobile reductions (lanes/roles/resources/controls) and which
  CORE strategic principle survives the cut.
Return a short structured summary only — do NOT dump raw pages.
```
Launch toy-research + rules-research (+ competitor-research) in one message to parallelize.

### B. `candidates.json` schema (source of truth)
```json
{
  "candidates": [
    {
      "id": "draft-showdown",
      "name": "Draft Showdown",
      "toy": { "name": "tap-to-draft (Mob Control)", "downloads": "~1B", "feel": "..." },
      "rules": { "from": "Autochess / TFT", "mode": "...", "kept": "...", "dropped": "..." },
      "pitch": "Draft Showdown = tap-to-draft + Autochess",
      "first_impression": "what the 2-second marketing GIF shows",
      "pillars": ["economy/draft tempo", "positioning", "synergy timing"],
      "starter_roster": [ { "unit": "...", "pillar": ["..."] } ],
      "sweet_spot": "3–4 readable plays; legible 1–2 turns ahead",
      "scores": { "mass_market": 4, "unique": 5, "competitive": 4, "monetizable": 4, "sweet_spot": 4 },
      "notes": "first-pass; verdict + biggest risk"
    }
  ]
}
```

### C. The soft-launch metric bar (carry into every score)
`CPI ≤ $1.5 · D7 > 20% · D14 > 15% · avg daily ≥ ~30 min · win-rate 60–80% · goal D30 > 20% @ 1yr.`
A concept that *can't* plausibly hit these (e.g. no "one more round", no clear paid progression)
scores low on the matching lens — don't paper over it.

## Golden rules

1. **Anchor, don't invent** — every concept = a *proven* toy + a *proven* rule-set; cite the real
   download scale and the real PC systems (research, never memory).
2. **Decisions over dexterity** — if mobile skill is twitch execution, simplify the rules until it's reading-the-board.
3. **Score for iconic** — the 4-lens test is a *gate*; a 0 on any lens kills the concept.
4. **Hit the sweet spot** — 3–4 readable plays, legible 1–2 turns ahead; flag corridors and chaos.
5. **Pillars first** — 2–3 strategic pillars; every unit expresses ≥1, or it doesn't belong.
6. **Marketable in 2 seconds** — design the first-impression GIF into the concept.
7. **Carry the metric bar** — judge every candidate against the soft-launch targets, honestly.
8. **One source → views** — `candidates.json` is truth; `board.html` and the brief are generated/derived.
9. **First-pass, say so** — these are paper judgments; validation is prototype + soft launch.
10. **Hand off cleanly** — the winning one-pager is the input to `gdd-builder`; offer to run it.
11. **Vietnamese prose, English tokens** — human text in Vietnamese; ids/keys/enums/metrics in English.

## Gotchas (learned from the deck's own case studies)

- **No freedom → no depth.** Over-simplified clones (the deck's *Color Clash / Archery Clash / Tiny
  Clash*) failed: no new synergies, no playstyles, too easy to master. Keep enough counters that
  mastery has somewhere to go.
- **Copying gameplay ≠ copying the feeling.** Don't reskin Clash Royale; reproduce *learn-by-playing,
  fight-with-friends, easy/hard*. Reskins read as derivative and don't break store noise.
- **A toy without depth is a hyper-casual game.** Mass downloads alone won't retain or monetize a
  midcore title — the *rules* are what create the competitive long tail.
- **Depth without a toy is a niche PC port.** Without the instantly-satisfying mobile feel it won't
  reach mass market or be marketable in 2 seconds.
- **Asserting download numbers from memory.** Always confirm scale with a search — figures drift and
  the credibility of the concept rests on them.
- **Scoring by gut average.** Use the rubric and the *veto* — a concept strong on three lenses and
  dead on the fourth is not a 3.75; it's a fix-or-kill.

## When to go deep

- Need the full method, the toy-library table, the worked combos, the sweet-spot model, MVP/v1 scope,
  or the marketability rules → read [`references/framework.md`](references/framework.md).
- Ready to render the comparison board → [`scripts/build_board.py`](scripts/build_board.py).
- Ready to write the winning concept → [`templates/concept-brief.md`](templates/concept-brief.md),
  then hand it to **`gdd-builder`** as the concept/pitch input.
