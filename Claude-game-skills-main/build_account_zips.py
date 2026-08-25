#!/usr/bin/env python3
"""Build Claude.ai account-ready skill ZIPs.

Claude.ai account Skills require `description` <= 200 chars (Claude Code allows
much longer). This copies each skill from skills/<name>/ into a staging dir,
replaces only the frontmatter `description` with a <=200-char version, leaves
SKILL.md body + scripts untouched, and zips each skill folder (folder at ZIP
root) into account-zips/<name>.zip ready to upload via Customize -> Skills.
"""
import os, re, shutil, zipfile, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, "skills")
STAGE = os.path.join(ROOT, "account-zips", "_staging")
OUT = os.path.join(ROOT, "account-zips")

# Short descriptions (<=200 chars) — preserve trigger keywords.
DESC = {
 "art-gen-2d": "Generate a game's full 2D art pack — heroes, enemies, items, icons, backgrounds, FX, sprite strips — with the Gemini image API, then cut out transparent PNGs and optimise for web.",
 "balance-sim": "Lock game balance with Monte-Carlo simulation on the real engine: thousands of seeded matches to measure win-rates and spreads, plus data-sync checks wired as a CI gate.",
 "char-3d-meshy": "Turn 2D character art into rigged, animated 3D models with the Meshy API (image-to-3D, auto-rig, animations), web-optimise the GLB, and load it in a no-build web game.",
 "char-3d-tripo": "Turn 2D art or text into rigged, animated 3D models with the Tripo API (PBR, auto-rig, retargeting) — a Meshy alternative — loaded by the same web-game GLTF loader.",
 "equipment-gear": "An equipment/gear paper-doll: slotted items that roll stats and grant set bonuses at 2/4/6 pieces, with equip/unequip/upgrade/recycle and a flat stat-bundle output.",
 "fsd-game-architecture": "Structure a web game with Feature-Sliced Design — a no-build vanilla-JS layout where each feature is an isolated slice, with downward-only imports and per-slice public APIs.",
 "game-builder": "Interactive wizard that builds a new web/mobile game: asks genre, art, monetization, and features, then assembles the matching reusable skills into a Feature-Sliced Design project.",
 "game-ui-ux": "UI/UX design system for casual games — a flat-comic 'Supercell look' visual language plus reusable screen, navigation, and juice patterns (modals, chests, reward reveals, FTUE).",
 "gamefeel-juice": "The game-feel/juice toolbox: make actions satisfying with screen shake, hit-stop, squash & stretch, impact pops, particles, camera punch, and audio-haptic coupling on the impact frame.",
 "gdd-builder": "Build, expand, or audit a Game Design Document for any genre — HTML for humans plus JSON/Markdown source of truth, bulk content via sub-agents, and balance/economy audit scripts.",
 "hero-roster": "A collectible character/hero roster: data-driven characters with rarity, archetype, passive, and unlock state, rendered with rarity frames, plus owning/selecting and a roster screen.",
 "liveops-retention": "Retention/liveops primitives, deterministic by date (no server): daily quests, 7-day login streaks, win streaks, a daily rivals leaderboard, and a progressive feature-unlock curve.",
 "localize": "i18n runtime for a web/mobile game: auto-detect device language on first launch, manual switch in Settings, plurals + number/date formatting, 45 LTR languages, per-language JSON strings.",
 "lootbox-gacha": "A Clash-Royale-style lootbox + gacha system: chests that unlock on a sequential timer queue, gem-skip, weighted rarity rolls with pity, and a juicy reward-reveal payload.",
 "matchmaking": "Form-based matchmaking: pick the next opponent's difficulty by recent form to hold win-rate in a target band, with capped upsets and a rival/nemesis layer. Includes a tuning sim.",
 "online-backend": "A zero-dependency online backend + offline-first client for a casual game: global/nearby leaderboards, clans, shareable challenges, and save sync — never blocks on the network.",
 "procedural-audio": "Add sound and music to a web game with zero audio files — a Web Audio synth for SFX (taps, impacts, pickups, win/lose) and synthesized BGM, all through one mutable master bus.",
 "replayability-modes": "Depth & variety without more buttons: a mutator/affix library (rules that hook mechanics), a roguelite run with pick-a-boon, draft/ban, multi-phase bosses, and loadout/skill-swap.",
 "social-viral": "Viral/social features for a web game: record a gameplay clip (canvas+audio), draw a branded share card, share via Web Share with download fallback, and generate challenge codes.",
 "stat-upgrade": "A 'Capybara Go'-style stat-upgrade system: spend currency to level core stats with a gate forcing even investment across a band, plus an accumulating milestone-reward track.",
 "tutorial-for-game": "FTUE/onboarding/tutorial for a web game: welcome card, forced play-gate (dim screen + hand points at the one required tap), first-session coach-marks, persistent-state tutorials, rookie quests.",
 "vfx-import": "Import pre-made VFX (flipbook sprite sheets, particles) into a web game with a blend convention: additive 'add' FX for light (sparks, glows) vs normal-blend tinted FX (debris, confetti).",
 "voodoo-idea-research": "Front-of-funnel game ideation: fuse a proven mobile toy + a competitive PC ruleset into concepts, score each on the 'iconic' 4-lens test + sweet-spot, output a ranked board + one-pager brief.",
 "web-game-foundation": "The tech backbone for a web-first mobile game: no-build vanilla scaffold, esbuild/PWA bundle, Capacitor Android/iOS, analytics (AppsFlyer+Firebase), monetization (AppLovin ads + IAP).",
}

def replace_description(text, new_desc):
    m = re.search(r'^---\n(.*?\n)---\n', text, re.S)
    if not m:
        raise ValueError("no frontmatter")
    fm = m.group(1)
    lines = fm.split('\n')
    out, i = [], 0
    replaced = False
    while i < len(lines):
        line = lines[i]
        if re.match(r'^description\s*:', line):
            # folded scalar avoids YAML mapping errors from ':' / quotes in the text
            out.append('description: >-')
            out.append(f'  {new_desc}')
            replaced = True
            i += 1
            # skip the folded/continuation lines until next top-level key
            while i < len(lines) and (lines[i].startswith((' ', '\t')) or lines[i].strip() == ''):
                # stop if we hit another top-level key after blank — but folded blocks are indented
                if lines[i] and not lines[i].startswith((' ', '\t')):
                    break
                i += 1
            continue
        out.append(line)
        i += 1
    if not replaced:
        # no description key — inject after name
        out2 = []
        for line in out:
            out2.append(line)
            if re.match(r'^name\s*:', line):
                out2.append(f'description: {new_desc}')
        out = out2
    new_fm = '\n'.join(out).rstrip('\n') + '\n'  # exactly one trailing newline before closing ---
    return text[:m.start(1)] + new_fm + text[m.end(1):]

def main():
    if os.path.exists(os.path.join(ROOT, "account-zips")):
        shutil.rmtree(os.path.join(ROOT, "account-zips"))
    os.makedirs(STAGE, exist_ok=True)
    skills = sorted(d for d in os.listdir(SRC) if os.path.isdir(os.path.join(SRC, d)))
    errors = []
    for name in skills:
        desc = DESC.get(name)
        if not desc:
            errors.append(f"{name}: no short description defined"); continue
        if len(desc) > 200:
            errors.append(f"{name}: description {len(desc)} > 200"); continue
        src_dir = os.path.join(SRC, name)
        stage_dir = os.path.join(STAGE, name)
        shutil.copytree(src_dir, stage_dir)
        sk = os.path.join(stage_dir, "SKILL.md")
        text = open(sk, encoding="utf-8").read()
        open(sk, "w", encoding="utf-8").write(replace_description(text, desc))
        # zip with folder at root
        zpath = os.path.join(OUT, f"{name}.zip")
        with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as z:
            for root, dirs, files in os.walk(stage_dir):
                dirs[:] = [d for d in dirs if d != "node_modules"]
                for fn in files:
                    if fn == ".DS_Store":
                        continue
                    full = os.path.join(root, fn)
                    rel = os.path.relpath(full, STAGE)  # keep <name>/ as root
                    z.write(full, rel)
        print(f"OK  {name:24s} desc={len(desc):3d} chars -> account-zips/{name}.zip")
    shutil.rmtree(STAGE)
    if errors:
        print("\nERRORS:", *errors, sep="\n  ")
        sys.exit(1)
    print(f"\nDone -> {OUT}  ({len(skills)} zips)")

if __name__ == "__main__":
    main()
