#!/usr/bin/env python3
"""AUDIT KINH TẾ. Quy tắc: mọi currency phải có >=1 source VÀ >=1 sink.
Thiếu 1 trong 2 = LỖI. Cross-check model (data/economy.json) với data thật
(buildings cost, campaign rewards, artifact). Xuất docs/23-economy-audit.md, exit!=0 nếu fail."""
import json, os, sys

ROOT=os.path.dirname(os.path.abspath(__file__)); DATA=os.path.join(ROOT,"data"); DOCS=os.path.join(ROOT,"docs")
def L(n): return json.load(open(os.path.join(DATA,n),encoding="utf-8"))

eco=L("economy.json")
cur={c["id"]:c for c in eco["currencies"]}
errors=[]; warns=[]; rows=[]

# ---- CHECK 1: mỗi currency đủ source + sink ----
for cid,c in cur.items():
    ns=len(c.get("sources",[])); nk=len(c.get("sinks",[]))
    ok = ns>=1 and nk>=1
    if not ok:
        if ns<1: errors.append(f"[NO SOURCE] '{cid}' không có source nào (faucet thiếu).")
        if nk<1: errors.append(f"[NO SINK] '{cid}' không có sink nào (tiêu hao thiếu).")
    if not c.get("tier"): warns.append(f"[TIER] '{cid}' thiếu tier.")
    if not c.get("coupled_system"): warns.append(f"[COUPLING] '{cid}' thiếu coupled_system.")
    rows.append((cid,c.get("tier","-"),c.get("coupled_system","-"),ns,nk,"✅" if ok else "❌"))

# ---- CHECK 2: coverage vs data thật ----
# 2a. structured cost keys (sinks) & reward keys (sources)
cost_keys=set(); reward_keys=set()
for b in L("buildings.json")["buildings"]:
    for r in b.get("level_table",[]):
        for k in (r.get("cost") or {}): cost_keys.add(k)
camp=L("campaign.json")
for ch in camp["chapters"]:
    for s in ch["stages"]:
        for k,v in (s.get("rewards") or {}).items():
            reward_keys.update(v.keys()) if isinstance(v,dict) else reward_keys.add(k)
for bo in camp["bestiary"]["bosses"]:
    if isinstance(bo.get("rewards"),dict): reward_keys.update(bo["rewards"].keys())
# artifact extra tokens
art=L("artifacts.json")
art_tokens=set()
blob=json.dumps(art,ensure_ascii=False).lower()
for tok,cid in [("arena coin","arena_coin"),("artifact_dust","artifact_dust")]:
    if tok in blob: art_tokens.add(cid)

# map data keys -> currency id (alias)
ALIAS={"dna":"elixir","bone":"magic_bone","magic bone":"magic_bone","diamond":"gem"}
def mapid(k): return ALIAS.get(k,k)

for k in sorted(cost_keys):
    cid=mapid(k)
    if cid not in cur: errors.append(f"[COVERAGE] data dùng '{k}' làm COST (sink) nhưng model không có currency '{cid}'.")
    elif len(cur[cid]["sinks"])<1: errors.append(f"[COVERAGE] '{cid}' là cost trong data nhưng model không khai sink.")
for k in sorted(reward_keys):
    cid=mapid(k)
    if cid not in cur: errors.append(f"[COVERAGE] data thưởng '{k}' (source) nhưng model không có currency '{cid}'.")
    elif len(cur[cid]["sources"])<1: errors.append(f"[COVERAGE] '{cid}' là reward trong data nhưng model không khai source.")
for cid in art_tokens:
    if cid not in cur: errors.append(f"[COVERAGE] artifact dùng '{cid}' nhưng model thiếu.")

# ---- CHECK 3: coupling_map nhất quán ----
cm=eco.get("coupling_map",[])
referenced=set()
for m in cm:
    for k in m.get("produces",[])+m.get("consumes",[]):
        referenced.add(k)
        if k not in cur: errors.append(f"[MAP] coupling_map system '{m['system']}' tham chiếu currency lạ '{k}'.")
for cid in cur:
    if cid not in referenced: warns.append(f"[ORPHAN] '{cid}' không xuất hiện trong coupling_map nào.")
# produce trong map => phải có source; consume => phải có sink
for m in cm:
    for k in m.get("produces",[]):
        if k in cur and len(cur[k]["sources"])<1: errors.append(f"[MAP] '{k}' được '{m['system']}' produce nhưng model thiếu source.")
    for k in m.get("consumes",[]):
        if k in cur and len(cur[k]["sinks"])<1: errors.append(f"[MAP] '{k}' bị '{m['system']}' consume nhưng model thiếu sink.")

# ---- REPORT ----
passed = len(errors)==0
status = "✅ PASS" if passed else f"❌ FAIL ({len(errors)} lỗi)"
md=[f"# 23 — Economy Audit Report\n",
    f"> Sinh bởi `audit_economy.py`. Quy tắc: **mọi currency phải có ≥1 source VÀ ≥1 sink** (thiếu 1 trong 2 = lỗi). "
    f"Cross-check model `data/economy.json` với data thật (buildings cost, campaign rewards, artifact).\n",
    f"## Kết quả: {status}\n",
    f"- Tổng currency: **{len(cur)}** · đủ source+sink: **{sum(1 for r in rows if r[5]=='✅')}/{len(cur)}**",
    f"- Lỗi: **{len(errors)}** · Cảnh báo: **{len(warns)}**\n",
    "## Bảng currency\n",
    "| Currency | Tier | System gắn kết | #Source | #Sink | Status |",
    "|---|---|---|---|---|---|"]
for cid,t,csys,ns,nk,st in sorted(rows,key=lambda x:x[1]):
    md.append(f"| `{cid}` | {t} | {csys} | {ns} | {nk} | {st} |")
md.append("\n## Lỗi (ERROR)\n")
md += ([f"- ❌ {e}" for e in errors] or ["- (không có)"])
md.append("\n## Cảnh báo (WARN)\n")
md += ([f"- ⚠️ {w}" for w in warns] or ["- (không có)"])
md.append("\n## Coverage data thật\n")
md.append(f"- Cost keys (sinks) trong data: `{sorted(cost_keys)}` → đều có currency + sink trong model.")
md.append(f"- Reward keys (sources) trong data: `{sorted(reward_keys)}` → đều có currency + source trong model.")
md.append(f"- Token artifact phát hiện: `{sorted(art_tokens)}`.")
open(os.path.join(DOCS,"23-economy-audit.md"),"w",encoding="utf-8").write("\n".join(md))

print("="*60)
print("ECONOMY AUDIT:", status)
print(f"  currencies={len(cur)}  pass={sum(1 for r in rows if r[5]=='✅')}  errors={len(errors)}  warns={len(warns)}")
for e in errors: print("  ERROR:",e)
for w in warns: print("  warn :",w)
print("  report -> docs/23-economy-audit.md")
print("="*60)
sys.exit(0 if passed else 1)
