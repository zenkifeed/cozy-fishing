#!/usr/bin/env python3
"""
build_board.py — render ideas/candidates.json -> ideas/board.html (self-contained comparison board).

Usage:
    python3 build_board.py [candidates.json] [board.html]
Defaults: ./candidates.json -> ./board.html  (also tries ./ideas/candidates.json)

The board ranks every candidate by its iconic-4-lens + sweet-spot score, applies the VETO rule
(any lens == 0 -> KILL, not averaged), and prints a summary table to stdout. candidates.json is the
source of truth; this script only renders it. Prose is Vietnamese by repo convention.
"""
import json, os, sys, html

LENSES = [  # (key, label, color)
    ("mass_market", "Mass-market", "#ff7a45"),
    ("unique",      "Unique",      "#7c5cff"),
    ("competitive", "Competitive", "#3da5ff"),
    ("monetizable", "Monetizable", "#23d0a3"),
    ("sweet_spot",  "Sweet spot",  "#ffd23d"),
]
MAX = 5

def esc(s): return html.escape(str(s)) if s is not None else ""

def score_of(c):
    """Total + veto. Returns (total:int, vetoed:bool, missing:list[label])."""
    s = c.get("scores", {})
    total, vetoed, missing = 0, False, []
    for key, label, _ in LENSES:
        v = s.get(key)
        if v is None:
            missing.append(label); continue
        total += int(v)
        if int(v) == 0:
            vetoed = True
    return total, vetoed, missing

def bar(key, label, color, val):
    if val is None:
        return f'<div class="lens"><span class="ll">{esc(label)}</span><span class="lv dim">—</span></div>'
    pct = int(round(100 * int(val) / MAX))
    kill = ' kill' if int(val) == 0 else ''
    return (f'<div class="lens"><span class="ll">{esc(label)}</span>'
            f'<span class="track"><span class="fill{kill}" style="width:{pct}%;background:{color}"></span></span>'
            f'<span class="lv">{esc(val)}</span></div>')

def chips(items, cls="chip"):
    return "".join(f'<span class="{cls}">{esc(x)}</span>' for x in (items or []))

def roster_rows(roster):
    if not roster: return '<span class="dim">—</span>'
    out = []
    for u in roster:
        unit = u.get("unit", "?"); pillars = u.get("pillar", [])
        out.append(f'<div class="ru"><b>{esc(unit)}</b> {chips(pillars,"pchip")}</div>')
    return "".join(out)

def card(c, rank):
    total, vetoed, missing = score_of(c)
    s = c.get("scores", {})
    toy = c.get("toy", {}); rules = c.get("rules", {})
    status = ('<span class="kill-badge">VETO — fix or kill</span>' if vetoed
              else f'<span class="rankn">#{rank}</span>')
    lens_html = "".join(bar(k, lab, col, s.get(k)) for k, lab, col in LENSES)
    toy_line = f'<b>Toy:</b> {esc(toy.get("name",""))} <span class="dim">({esc(toy.get("downloads","?"))})</span> — {esc(toy.get("feel",""))}'
    rules_line = (f'<b>Rules:</b> {esc(rules.get("from",""))} · <i>{esc(rules.get("mode",""))}</i><br>'
                  f'<span class="keep">giữ: {esc(rules.get("kept",""))}</span> '
                  f'<span class="drop">bỏ: {esc(rules.get("dropped",""))}</span>')
    miss = f'<div class="missing">⚠ thiếu điểm: {esc(", ".join(missing))}</div>' if missing else ""
    return f"""
    <article class="card{' vetoed' if vetoed else ''}">
      <header>
        <div class="title"><h2>{esc(c.get('name','?'))}</h2>{status}</div>
        <div class="total">{total}<span>/{MAX*len(LENSES)}</span></div>
      </header>
      <p class="pitch">{esc(c.get('pitch',''))}</p>
      <p class="ff">🎬 <b>2s:</b> {esc(c.get('first_impression',''))}</p>
      <div class="tr">{toy_line}</div>
      <div class="tr">{rules_line}</div>
      <div class="pillars"><b>Pillars:</b> {chips(c.get('pillars'))}</div>
      <div class="roster">{roster_rows(c.get('starter_roster'))}</div>
      <div class="sweet"><b>Sweet spot:</b> {esc(c.get('sweet_spot',''))}</div>
      <div class="lenses">{lens_html}</div>
      {miss}
      <p class="notes">{esc(c.get('notes',''))}</p>
    </article>"""

CSS = """
*{box-sizing:border-box} body{margin:0;background:#0f1115;color:#e6e9ef;
 font:15px/1.5 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;padding:28px}
.wrap{max-width:1180px;margin:0 auto}
h1{font-size:26px;margin:0 0 4px} .sub{color:#9aa6b8;margin:0 0 18px}
.bar{display:flex;gap:14px;flex-wrap:wrap;background:#161a22;border:1px solid #2a3242;border-radius:12px;padding:12px 16px;margin-bottom:22px;font-size:13px}
.bar b{color:#ffd23d}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:18px}
.card{background:#1a1f2b;border:1px solid #2a3242;border-radius:14px;padding:16px}
.card.vetoed{border-color:#ff4d4d66;background:#211a1f}
header{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}
.title{display:flex;align-items:center;gap:8px;flex-wrap:wrap} h2{font-size:18px;margin:0}
.rankn{background:#7c5cff;color:#fff;border-radius:20px;padding:1px 9px;font-size:12px;font-weight:700}
.kill-badge{background:#ff4d4d;color:#fff;border-radius:20px;padding:1px 9px;font-size:11px;font-weight:700}
.total{font-size:26px;font-weight:800;color:#23d0a3;white-space:nowrap} .total span{font-size:13px;color:#6b7689}
.pitch{font-weight:600;margin:8px 0 2px} .ff{color:#cdd3df;margin:2px 0 10px;font-size:13px}
.tr{font-size:13px;color:#cdd3df;border-top:1px solid #232a38;padding:7px 0}
.keep{color:#8be04e} .drop{color:#ff9b6b}
.pillars,.sweet{font-size:13px;padding:7px 0;border-top:1px solid #232a38}
.chip{display:inline-block;background:#2a3242;border-radius:7px;padding:1px 8px;margin:2px 3px 0 0;font-size:12px}
.pchip{display:inline-block;background:#7c5cff33;border:1px solid #7c5cff66;border-radius:6px;padding:0 6px;margin-left:4px;font-size:11px}
.roster{border-top:1px solid #232a38;padding:7px 0} .ru{font-size:13px;margin:2px 0}
.lenses{border-top:1px solid #232a38;padding-top:9px;margin-top:5px}
.lens{display:flex;align-items:center;gap:8px;margin:4px 0;font-size:12px}
.ll{width:92px;color:#9aa6b8} .lv{width:18px;text-align:right;font-weight:700}
.track{flex:1;height:8px;background:#11151d;border-radius:5px;overflow:hidden}
.fill{display:block;height:100%;border-radius:5px} .fill.kill{background:#ff4d4d!important}
.missing{color:#ffb04d;font-size:12px;margin-top:6px}
.notes{color:#9aa6b8;font-size:12px;font-style:italic;border-top:1px solid #232a38;padding-top:8px;margin:9px 0 0}
.dim{color:#6b7689}
"""

def build(data):
    cands = data.get("candidates", [])
    ranked = sorted(cands, key=lambda c: (score_of(c)[1], -score_of(c)[0]))  # vetoed last, then high score first
    # assign visible ranks only to non-vetoed
    cards, rank = [], 0
    for c in ranked:
        if not score_of(c)[1]:
            rank += 1
        cards.append(card(c, rank))
    mb = data.get("metric_bar", {})
    band = mb.get("winrate_band", [0.6, 0.8])
    bar_html = (f'<div class="bar"><span>🎯 <b>Soft-launch bar:</b></span>'
                f'<span>CPI ≤ ${mb.get("cpi_max",1.5)}</span>'
                f'<span>D7 &gt; {int(mb.get("d7_min",0.2)*100)}%</span>'
                f'<span>D14 &gt; {int(mb.get("d14_min",0.15)*100)}%</span>'
                f'<span>daily ≥ {mb.get("daily_min_minutes",30)}m</span>'
                f'<span>WR {int(band[0]*100)}–{int(band[1]*100)}%</span></div>')
    title = esc(data.get("game_working_title", "Game ideation — concept board"))
    lens = esc(data.get("model_lens", "f2p-midcore-pvp"))
    return f"""<!doctype html><html lang="vi"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>{title}</title>
<style>{CSS}</style></head><body><div class="wrap">
<h1>{title}</h1><p class="sub">Toy × Rules concept board · lens: {lens} · {len(cands)} candidates</p>
{bar_html}<div class="grid">{''.join(cards)}</div></div></body></html>"""

def main():
    src = sys.argv[1] if len(sys.argv) > 1 else None
    if not src:
        for cand in ("candidates.json", os.path.join("ideas", "candidates.json")):
            if os.path.exists(cand): src = cand; break
        src = src or "candidates.json"
    out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(src) or ".", "board.html")
    with open(src, encoding="utf-8") as f:
        data = json.load(f)
    html_out = build(data)
    with open(out, "w", encoding="utf-8") as f:
        f.write(html_out)

    # stdout summary table
    rows = []
    for c in data.get("candidates", []):
        total, vetoed, missing = score_of(c)
        flag = "KILL(veto)" if vetoed else ("?missing" if missing else "ok")
        rows.append((total, c.get("name", "?"), flag))
    rows.sort(key=lambda r: -r[0])
    print(f"Wrote {out}  ({len(rows)} candidates)\n")
    print(f"  {'SCORE':>6}  {'STATUS':<12} NAME")
    for total, name, flag in rows:
        print(f"  {total:>6}  {flag:<12} {name}")
    print("\n  Veto rule: any lens == 0 -> fix or kill (not averaged).")

if __name__ == "__main__":
    main()
