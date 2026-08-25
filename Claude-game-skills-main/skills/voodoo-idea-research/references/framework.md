# The Midcore Prototyping Framework — full playbook

This is the distilled method behind the `voodoo-idea-research` skill, from the *Midcore Prototyping
Guidelines* deck. Read it when `SKILL.md` isn't enough. Human-facing prose you produce should be
Vietnamese; keep machine tokens (ids, metric labels) in English.

---

## 0. The thesis (why this method exists)

- **Don't rely on luck — beat it.** Iconic midcore games are **multiplayer**. The top-grossing US
  midcore games are dominated by multiplayer titles.
- **PvP Battle is how we win.** Compared to other midcore shapes (Sports/action, Tabletop, 4X, Squad
  RPG, Luck-battle), **PvP Battle** has the best combination of: healthy **CPI vs LTV**, **short-term
  monetization**, ability to **scale**, and it's prototypable in **~1 month**.
- **North Star: Clash Royale.** $3B+ lifetime revenue. Its DNA: *learn by playing · fight with
  friends · easy to play, hard to master.* **Do NOT copy Clash Royale's gameplay — replicate the
  feeling.**
- **Proof it still works:** *Castle Busters* — June 2025 prototype → September 2025 soft launch →
  March 2026 top charts. "PvP Battle is rocket hot."

---

## 1. The hit-game recipe (the four ingredients)

> **All your friends won't shut up about this game** = **Iconic game + Mass Market.**
> An iconic game is **Competitive + Unique**; mass market makes everyone *able* to want it.

```
HIT = Unique × Competitive × Mass-market × Monetizable
```

### Unique = Toy + Rules
Combine a **toy** and a **set of rules** to make a hit.
- **Toy** = fun to play on the phone, downloaded by millions (instant, satisfying, watchable).
- **Rules** = deep enough for competition — usually borrowed from **top competitive PC games**.
- *Don't invent the rules — mobilize PC rules.* (e.g. Warcraft III → DotA mod → League of Legends →
  simplified for mobile MOBAs.) **Great toys make great PvP games:** Angry Birds' slingshot (~1.5B
  downloads) kept its feel and was built into a PvP game (*Castle Busters*); see also Bowmaster, Tank
  Stars, Archery Bastions.

### Competitive = Multiple playstyles + Skill-based (give players freedom)
- Balanced unit design · multiple win conditions · action & reaction · *easy to learn, hard to master.*
- **Out-smart, don't out-click.** On mobile, **skill must come mostly from decisions, not dexterity.**
  Examples of the simplification: *lane push* 3 lanes → **2 lanes**; *team & roles* → **1v1, no roles**;
  *move + aim* → **auto-pathing**; *resources* → **elixir** (coins/XP/shop collapsed).
- **Learning (failure modes):** *Color Clash* (no new synergies, no playstyles), *Archery Clash*
  (limited counters, too easy to master), *Tiny Clash* (lack of strategy, simple shooting). **No
  freedom → no depth.**

### Mass-market = Unique + Fun (make everyone want to play)
- Innovative concept · eye-catching visuals · intuitive rules · constant feedback → **marketable
  gameplay.** (Brawl Stars, Castle Clasher.)

### Monetizable = Deckbuilding + Desirable (the secret sauce: make them pay to compete)
- Many units to win · make power **visual** · powerful **game feel** · **looks iconic** → monetize
  competition. (Clash Royale.)

---

## 2. Worked combinations (Toy + Rules → concept)

Use these as templates for Phase 3. The pattern is always `Concept = Toy + Rules`.

| Concept | Toy (mobile feel) | Rules (competitive depth) | Also references |
|---|---|---|---|
| **Castle Clashers** | Slingshot (Tank Stars) | Squad seek-and-destroy (Worms) | Battleship |
| **Hex Warrior** | Flip-the-tile (Hex Takeover) | RTS (Warcraft III) | — |
| **Draft Showdown** | Tap-to-draft (Mob Control), mob effect + mayhem (Survivor.io) | Autochess (Team Fight Tactics) | — |
| **Rocket League** (bonus, "go crazy") | Racing / driving | Football | unique toy+rules mix: intuitive, fun to watch, competitive, relatable |

---

## 3. The mobile-TOY library (Phase 1 anchors)

Start from a **super-popular mobile toy**. Confirm real download scale with a search; these are the
deck's order-of-magnitude anchors and the canonical example titles:

| Toy / mechanic | Scale (DLs) | Example titles |
|---|---|---|
| Snake | ~2.5B+ | Slither, Paper.io |
| Shooter | ~2B | Johnny Trigger, Sniper 3D |
| Hill racing | ~2B | Dune, Hill Climb |
| Timing / rhythm | ~2B+ | Magic Tiles, Knife Hit |
| Slingshot | ~1.5B+ | Bowmaster, Angry Birds 2 |
| Growth | ~1B | Crowd City, Hungry Shark |
| Cut | ~1B | Cut the Rope, Fruit Ninja |
| Ball destruction | ~1B | Smash Hit, Helix Jump |
| Maze | ~1B | Amaze, Tomb of the Mask |
| Eat | ~1B | All in Hole, Hole.io |
| Ragdoll | ~1B | Stumble Guys, Kick the Buddy |
| Stacking | ~1B | Pizza Ready, Bridge Race |

A good toy is: **mobile-friendly & fun · downloaded by millions · easy to turn competitive · "one
more round."**

---

## 4. Adapting PC rules to mobile (Phase 2 method)

1. **Pick a leading game** — a competitive game played globally by millions.
2. **Choose a game mode** — an **official** mode *or* a **community mod** (DotA began as a Warcraft III
   custom map — the most-played one).
3. **Simplify its rules for mobile** — **reduce actions-per-minute**; decide **which core principles
   to keep**. The skill is in the cut: throw away execution load, preserve the strategic decision.

Canonical reductions (from the deck): 3 lanes → 2; teams & roles → 1v1, no roles; move + aim →
auto-pathing; coins/XP/shop → a single elixir-style resource.

---

## 5. The fun-to-play / hard-to-master sweet spot (Phase 4)

**Test question:** *Can a skilled player read and outplay the opponent without calculating every
outcome?*

```
Too few options ........... SWEET SPOT ............ Too many options
- 2 options                - 3 to 4 plays            - infinite options
- feels like a corridor    - readable 1–2 turns      - overwhelmed, play randomly
- no counter-play            ahead                   - luck beats skill
- one strategy always wins - multiple viable        - outcome stays uncertain
- no skill, no metagame      strategies                (uncertainty ≠ depth)
```

Aim for the middle: **multiple viable strategies, outcomes legible 1–2 turns ahead.** Corridors are
boring; chaos turns skill into luck.

---

## 6. Strategic pillars & unit design (Phase 4)

**Pick 2–3 strategic pillars; every unit must express at least one.** This is how you get depth
without chaos — each unit is a *legible answer* to a pillar.

Worked example — **Clash Royale**, pillars = *Elixir management · Push lane, destroy tower · Timing &
placement*:

| Unit | Cost | How it expresses a pillar |
|---|---|---|
| Goblin Barrel | 3 elixir | Spawns directly in enemy territory — forces a fast reaction (timing/placement) |
| P.E.K.K.A | 7 elixir | Massive cost, very high damage — high investment, timing is key (elixir mgmt) |
| Hog Rider | — | Ignores troops, targets buildings only; fast, low HP (push-a-lane) |
| Giant | — | Tank that absorbs damage; a shield to push towers (push-a-lane) |
| Fireball | — | Splash spell; mistimed = wasted elixir (it's not persistent) (timing) |
| Inferno Tower | — | Defensive building; exact position decides which lane is covered (placement) |

When you draft a starter roster for a candidate, **tag every unit with the pillar(s) it serves.** A
unit that serves none doesn't belong in the prototype.

---

## 7. Sanity check — "think iconic!" (Phase 5 gate)

Four lenses. Score 0–5; a **0 on any lens is a veto** (fix or kill), not an average-down.

| Lens | The question |
|---|---|
| **Mass-market** | Does it break through the noise of the stores? |
| **Unique** | Is the rule & fun obvious in **under 3 seconds** for everyone? |
| **Competitive** | Can players build **diverse playstyles** and **long-term mastery**? |
| **Monetizable** | Is the **progression worth paying for**? |

---

## 8. Targets — soft-launch metric bar

The goal: *let's build iconic, social-first games that can exceed* **20% D30 retention after a year.**

| Metric | Target |
|---|---|
| CPI | **≤ $1.5** |
| D7 retention | **> 20%** |
| D14 retention | **> 15%** |
| Avg daily playtime | **≥ ~30 min** |
| Avg win-rate | **60–80%** |
| (1-year goal) D30 retention | **> 20%** |

A high target win-rate (60–80%) is intentional: players should feel they're *winning* — but pre-launch
iteration tunes the *challenging* layer to **~70% WR**, high enough to support monetization.

---

## 9. Development scope — what v1 actually contains

**Minimum requirements for v1** (build these):
- Tutorial & core gameplay
- **One** game mode
- **Convincing bots** (so you don't need a live population to test the feel)
- **Deck upgrade system**
- Player **stats & trophy count**

**Explicitly deferred (NOT in v1):** Complex meta · real matchmaking · monetization (IAPs/Ads). Prove
the core loop first.

**Requirements for pre-launch iteration:**
- One **deckbuilding meta layer**
- **~70% WR** — challenging enough to support monetization
- **D14 content** — enough to retain to day 14

---

## 10. Marketability — the 4 Golden Rules

> **Capture their eyes, to capture their friends.** If you can't show why it's fun in ~2 seconds,
> players won't talk about it. We have only **1–2 seconds** to catch attention; **show real gameplay
> in the best light**; **no one likes ads, so make it look fun.**

1. **Clarify the gameplay** — Simple · Cool · Objective-based.
2. **Catch attention in the first second** — In action · In context · Unusual.
3. **Keep it interesting for 30s** — Urgency · Frustration · Satisfaction.
4. **Make the game juicy & alive** — Rewarding · Alive · VFX.

Design these *into the concept* (the 2-second first-impression GIF), not as an afterthought. In this
repo, the execution of #4 is covered by `gamefeel-juice` and `game-ui-ux`.

---

## 11. How this hands off to the rest of the repo

```
voodoo-idea-research  →  the winning concept-brief.md
        │
        ▼
   gdd-builder      →  full design (data/*.json + GDD.html) — the source of truth
        │
        ▼
   game-builder     →  assembles foundation + feature skills into a runnable project
```

The pillars and starter roster you produce here become the seed for `gdd-builder`'s unit/economy
data; the marketability beats map onto `game-ui-ux` + `gamefeel-juice`; the metric bar feeds
`balance-sim` (win-rate band) and `matchmaking` (the 60–80% target band).
