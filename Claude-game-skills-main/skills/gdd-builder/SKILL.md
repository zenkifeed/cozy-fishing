---
name: gdd-builder
description: >-
  Build, expand, or audit a Game Design Document (GDD) for a video game of ANY genre (RPG, shooter,
  strategy, roguelike, puzzle, card, racing, MOBA, sim, idle; mobile/PC/console). Data-driven dual-output:
  a self-contained HTML overview for humans PLUS JSON (source of truth) + Markdown for AI/engine; bulk
  content (levels, units, items, abilities, enemies, quests…) via parallel sub-agents; balance/economy
  integrity enforced by deterministic normalize + audit scripts. USE whenever the user wants to create,
  write, expand, restructure, or audit a GDD, game systems/feature spec, level/content/progression design,
  or in-game economy/balance — even without the word "GDD", any genre; also to turn a concept, pitch, or
  reference game into structured design docs, or to check every currency/resource has a source and a sink.
  Do NOT use for non-design game tasks: gameplay/engine code, build/CI, marketing/store copy, narrative
  scripts, player guides/wikis, analytics dashboards, API docs, studio finance, or proofreading.
---

# GDD Builder

A **genre-agnostic** method for producing a **Game Design Document** that serves two audiences at
once — a polished **HTML** read for humans and **JSON + Markdown** for AI/engine — all generated
from a single data source so nothing drifts out of sync. It works the same whether the game is an
RPG, a shooter, a roguelike, a puzzle game, a strategy title, or anything else; only the *content
domains* change (levels, units, weapons, abilities, factions, quests, items, currencies…).

This skill is the operating manual. The full playbook with rationale lives in
[`references/workflow.md`](references/workflow.md) — read it when you need depth on a phase.
Working reference implementations of the three core scripts are in [`scripts/`](scripts/); they
come from one worked example (a creature-collector RPG) — **read the patterns and adapt the schema
to whatever genre you're working on.**

## Output language — default **Vietnamese**

Write **all human-facing prose in Vietnamese** by default: every concept doc (`docs/NN-*.md`), the
data-schema doc, generated reports, and the inline text in `GDD.html` + the data pages. When you
fan out generation sub-agents, **explicitly tell them to write their prose/text fields in
Vietnamese**. Keep everything **machine-readable in English** so the engine/tooling stay portable:
JSON keys, `id`s, enum values, formulas, file/field names, and code. In-game display strings (unit
names, blurbs, ability text) default to Vietnamese too, unless the game's flavor or the user says
otherwise. The user can always request another language — this is just the default; honor an
explicit override.

## Core philosophy (internalize this first)

1. **Dual output, single source.** Humans want to read in place (a self-contained `GDD.html`),
   AI/engines want structured data (`data/*.json`) and `.md`. Author the **data once**, then a
   **build script renders every view**. Editing data and re-running the build keeps HTML and md
   perfectly in sync — this prevents the classic GDD rot where the doc and the numbers disagree.
2. **Data is the source of truth.** Never hand-type large content into HTML/md. It goes in
   `data/*.json`; the build script is the only thing that writes the views.
3. **Enforce integrity with scripts, not vigilance.** Balance rules and invariants (e.g. "every
   currency has a source and a sink", "stat totals match the budget", "difficulty curve is
   monotonic", "every quest reward item exists") are checked by **audit/normalize scripts that run
   as build gates**. A violated rule should fail loudly, not depend on someone remembering.

## Adding depth & replay without bloat (the variety invariants)

When a GDD needs *more depth / replay value / battle variety* on top of a working core loop, design
it so the floor stays low. These invariants (proven on Slapstick; the systems live in
`replayability-modes`) belong in the design doc and become `balance-sim` gates:

1. **Depth from the match's VARIABLES, not more buttons.** The cheapest, biggest lever for variety
   is changing the *rules* of a match (modifiers/affixes) and chaining matches into *runs* — reusing
   the engine. The player still operates the same controls; only the context changes. Adding inputs
   raises the floor and bloats the engine; adding variables doesn't.
2. **Never add flat power — hook a mechanic.** Every affix/boon/perk/upgrade modifies *how a
   mechanic behaves*, with a hard cap, not a raw `+stat`. Flat damage power-creeps and erases
   identity. (This generalizes the economy gate: it keeps the *power* budget honest like the
   source/sink gate keeps the *currency* budget honest.)
3. **One new decision axis per milestone.** Each unlock introduces exactly one new thing to decide
   (a loadout slot, *or* a mastery perk, *or* a new mode) — never several at once. Sequence the
   unlocks; don't dump them on a new player.
4. **The skill shell must not drop.** Under any modifier + any stat gap, a better-handed player can
   still flip the match (target a 10–15% upset). If a change makes outcomes deterministic, it's a
   design bug, not depth.
5. **Symmetric → ranked, asymmetric → PvE.** Ranked variety must be applied to both sides (can't
   skew win-rate by construction); one-sided modifiers (enemy shields, HP mult) are PvE-only.
6. **New systems stay isolated from core balance.** Design them so the base win-rate is provably
   unchanged when the system is off — then a sim asserts it (see `balance-sim` isolation proof).

## Step 0 — Interview the brief FIRST (use AskUserQuestion)

Before researching or writing anything, **interview the user with `AskUserQuestion`** (selectable
options / checkboxes) to scope the GDD. Don't start generating off a vague one-liner — pin the brief
first. If the user already gave a concept/pitch/reference, **infer what you can and only ask the
gaps**, then confirm.

**Round 1 (one AskUserQuestion call, up to 4 questions):**
1. **Genre** (single): `RPG / collector` · `Strategy / tycoon / idle` · `Action / arcade / shooter` ·
   `Puzzle / casual / card`
2. **Business model** (single): `F2P mobile (ads + IAP)` · `Premium / paid` · `PC / console` ·
   `Web / prototype`
3. **Scope** (single): `One-page pitch` · `Core-systems MVP` · `Full GDD (all pillars)` ·
   `One specific system`
4. **Output language** (single): `Tiếng Việt (mặc định)` · `English` · `Song ngữ`

**Round 2 (one AskUserQuestion call):**
5. **Pillars to cover** (multiSelect): `Core loop & progression` · `Economy & monetization` ·
   `Content (levels/units/items)` · `Meta & liveops`
6. **Content volume** (single): `Nhỏ (vài món)` · `Vừa (hàng chục)` ·
   `Lớn (hàng trăm — parallel agents)`
7. **Reference game?** (single): `Có — sẽ nêu tên (anchor Phase 0 research)` · `Không — concept gốc`

Use the answers to set: the genre lens for every pillar, which pillars to write (Phase 1) + which
data domains to generate (Phase 3) + their volume (solo vs parallel agents), whether to include a
monetization pillar, the output language for all prose, and whether Phase 0 researches a reference.
Then proceed down the pipeline. **Scope = "one specific system"** → skip straight to Phase 3/4 for
that domain.

## Pipeline

```
[Interview the brief] → [Research reference] → [Concept docs] → [Generate data (parallel agents)]
        → [normalize_*.py (balance)] → [audit_*.py (GATE)] → [build_*.py → HTML + md] → [Verify]
```

## Standard file layout

Create this in the project root. Name data files after **your game's domains**, whatever they are:

```
<Game>/
├── GDD.html                 # human overview: sidebar nav, self-contained (inline CSS), content inline
├── <domain>.html            # one page per big dataset, generated (e.g. levels/units/items/economy)
├── data/*.json              # SOURCE OF TRUTH (engine + AI) — e.g. levels.json, units.json,
│                            #   weapons.json, abilities.json, enemies.json, economy.json …
├── docs/
│   ├── README.md            # index + system-dependency map
│   └── NN-*.md              # concept docs (hand-written) + data docs (generated)
├── build_pages.py           # renders data/*.json → *.html + docs/*.md
├── normalize_balance.py     # deterministic balance pass + report
└── audit_*.py               # invariant gate(s); exit≠0 on violation
```

## The phases

Work through these in order. Skip or revisit as the request dictates — if the user only wants one
new system, jump straight to Phase 3/4 for that domain.

### Phase 0 — Research the reference (right after the interview)
Using the interview's genre + reference answer: if there's a reference game, store/Steam link, pitch,
or genre, **WebFetch the relevant pages** and
any wiki to extract the real name, developer, genre, shipped systems, and features. Ground the
design in what actually exists, then extend per the brief. Don't invent systems you could confirm.

### Phase 1 — Concept docs (the skeleton)
Split the GDD into **pillars** suited to the genre (overview, core loop, the game's main systems,
progression, level/content design, economy if any, monetization if F2P, UI/UX, art/audio, and a
final **data-schema/balancing doc**). One `.md` per pillar with tables, formulas, and a short "rule
for dev/AI" callout. Add `docs/README.md` as an index + a system-dependency map. **Put every
formula, curve, and naming convention in the data-schema doc**; other docs reference it. This keeps
concept stable while data churns.

### Phase 2 — Human HTML
Build `GDD.html` **self-contained** (inline CSS), with a sticky sidebar nav and **all concept
content inline** — humans dislike being bounced to `.md` files. The `.md`/JSON are for AI.

### Phase 3 — Bulk data generation (parallel sub-agents)
For large content (hundreds of items of any kind — levels, units, weapons, abilities, enemies,
quests, cards, tracks…), **fan out sub-agents in a single message** so they run concurrently. Each
agent owns one JSON file and follows one **strict shared spec** (schema + exact counts + budgets +
ID convention), **self-validates before writing**, and returns only a short summary (never dumps
JSON). Agents produce **content only**; the build script owns **presentation** — this keeps
formatting uniform across agents. Use a cheaper model (e.g. sonnet) for bulk generation. See the
agent spec template below.

### Phase 4 — Derived systems (read data → produce dependents)
Systems that reference canonical data (crafting recipes → item IDs, skill trees → ability IDs,
level encounters → enemy IDs, loadouts → weapon IDs) must have their agent **READ `data/`** first
and **verify every referenced ID exists** (aim for zero invalid IDs). Derived content pointing at
non-existent data is the most common silent breakage.

### Phase 5 — Balance pass (deterministic)
Don't hand-tune hundreds of items. Write/adapt a **normalizer** that scales numbers to the formulas
in the data-schema doc (preserving each item's ratio/identity so it keeps its character), fixes
rounding to hit targets, rebuilds broken progression/difficulty curves (monotonic, anchored to
milestones like chapter/wave/tier), and **emits a before/after report**. See
`scripts/normalize_balance.example.py`.

### Phase 6 — Audit gate (invariants)
Write an **audit script** for each business invariant, cross-check the model against the real data,
print a PASS/FAIL table, and **`sys.exit(0/1)`** so it works as a build gate. Test the failing
direction too (deliberately break one record to confirm it's caught). The canonical example —
useful in almost any game with an economy — is *every currency/resource must have ≥1 source AND ≥1
sink*, in `scripts/audit_economy.example.py`. Write similar gates for whatever your genre needs
(e.g. "every unlock is reachable", "no orphan level").

### Build & integrate
Run the build script to (re)generate all HTML + md. Wire new pages into `GDD.html` (sidebar link +
a hero card + an inline callout in the relevant concept section). Update `docs/README.md`.

### Verify (every time)
Check HTML is well-formed (parse and count for unclosed/stray tags), local links resolve, counts
match the spec, and audits PASS. Report results honestly — structural integrity (audits green) is
**not** the same as balanced values; say numbers are first-pass pending playtest/telemetry.

## Reusable patterns

### A. Sub-agent generation spec (fill in the blanks, any entity type)
```
You are generating data for game "[GAME]" ([GENRE]). Task: produce [ENTITY] for [SCOPE].
READ to match conventions: [docs/NN-…].
=== SCHEMA === [list every field + ONE full example item]
=== CONSTRAINTS === EXACT count; distribution by [tier/zone/act]; budget [per rarity/tier];
                    ID convention "[pattern]"; any genre-specific rules.
=== LANGUAGE === Prose & text-field VALUES (name/blurb/desc/flavor) in Vietnamese; keep ids/keys/enums/formulas in English.
=== OUTPUT === Write VALID JSON (no comments) to EXACT path data/[file].json: {structure}.
Self-check [exact count / unique ids / JSON parses] BEFORE writing.
Return ONLY a short summary (counts + distribution + a few examples). Do NOT print the JSON.
```
Launch several of these in one message to parallelize.

### B. Build script (one file, many renderers)
Keep **one shared CSS** + a `page(title, nav, body)` helper so all pages share a theme. Each domain
gets a `build_X()` that loads its JSON and emits **HTML (table + interactive filter JS via
data-attributes)** and **md** from the same data. Always **HTML-escape** text fields and **map
ID→name** for display (don't leak raw ids). See `scripts/build_pages.example.py`.

### C. Audit / normalize gate
Audit: load → assert each entity satisfies the rule → cross-check against real data → print
PASS/FAIL → exit code. Normalize: scale/clamp to the canonical formula, preserve ratios, fix
rounding, write a before/after report.

## Golden rules

1. Research before designing — anchor to the real reference game/genre conventions.
2. JSON is the source of truth — never hand-edit generated HTML/md; regenerate.
3. One source → many views — humans (HTML) and AI (JSON/md) come from the same place.
4. Numbers are data-driven (in config); formulas live in the data-schema doc.
5. Agents make content; scripts make presentation.
6. All randomness is seeded & deterministic (consistent re-roll/replay/preview).
7. Important rules are audit gates — a violation is a build failure.
8. Verify every time — well-formed HTML, resolving links, correct counts, audits pass.
9. Numbers are first-pass — say so; structural integrity ≠ tuned balance.
10. Iterate on format feedback (e.g. one mega-file vs separate pages for big data).
11. **Docs default to Vietnamese prose** — concept docs, reports, and human-facing HTML in
    Vietnamese; keep machine tokens (JSON keys/ids/enums/formulas/code) in English for portability.
    Honor an explicit request for another language.

## Gotchas (learned the hard way)

- **Agents interpret "budget" differently** → always normalize after generation; don't trust raw
  multi-agent numbers.
- **Progression/difficulty curves break** when an agent computes `r^index` globally → rebuild
  deterministically (monotonic, anchored to milestones).
- **Render leaks IDs** instead of names → the build must map `id→name` (e.g. enemies in levels,
  sets on items, abilities on units).
- **One-sided currency/resource** (only a reward, or only a cost) is the classic economy bug → the
  source/sink audit catches it; add the missing side.
- **Variable shadowing** in scripts (e.g. naming a loop var `sys`) breaks `sys.exit` — name carefully.
- **`file://` + fetch(JSON)** hits CORS → server-side render data into the HTML, or inline the JSON.
- **`grep -c` counts lines**, misleading when a whole table is on one line → count occurrences
  (`grep -o … | wc -l`).

## When to go deep

- Need the full rationale, the worked-example scale, or the start-a-new-GDD checklist →
  read [`references/workflow.md`](references/workflow.md).
- Need concrete, working code for build/normalize/audit → read the matching file in
  [`scripts/`](scripts/). These are real implementations from one shipped GDD build (a
  creature-collector RPG) — **the patterns are universal; swap the schema specifics for your genre.**
