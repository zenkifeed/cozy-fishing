#!/usr/bin/env python3
# Build script: đọc data/*.json → render các trang HTML (đồng bộ theme GDD.html) + docs/*.md cho AI.
import json, os, html, glob

ROOT = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(ROOT, "data")
DOCS = os.path.join(ROOT, "docs")

def load(name): return json.load(open(os.path.join(DATA, name), encoding="utf-8"))
def esc(s): return html.escape(str(s)) if s is not None else ""

RARITY_ORDER = ["common","rare","epic","legendary","mythic"]
RARITY_COL = {"common":"#9aa6b8","rare":"#34d27b","epic":"#3da5ff","legendary":"#b07bff","mythic":"#ff7a45"}
RARITY_VI = {"common":"Common","rare":"Rare","epic":"Epic","legendary":"Legendary","mythic":"Mythic"}
ELEM_COL = {"fire":"#ff6b3d","water":"#3da5ff","earth":"#c79a5c","electric":"#ffd23d","toxic":"#a85cff",
    "neutral":"#9aa6b8","plague":"#8be04e","magma":"#ff5630","storm":"#5cc6ff","spore":"#b9f06a",
    "plasma":"#ff7ae0","void":"#9b6bff","wind":"#9cf0d9"}
CLASS_EMOJI = {"mammal":"🦙","avian":"🦅","reptile":"🦎","aquatic":"🐟","insectoid":"🐛","aberrant":"👾"}
CLASS_VI = {"mammal":"Mammal","avian":"Avian","reptile":"Reptile","aquatic":"Aquatic","insectoid":"Insectoid","aberrant":"Aberrant"}
SLOTS = ["head","torso","front_limbs","hind_limbs","tail","wings","horns","skin"]
SLOT_VI = {"head":"Head","torso":"Torso","front_limbs":"Front Limbs","hind_limbs":"Hind Limbs",
    "tail":"Tail","wings":"Wings","horns":"Horns","skin":"Skin"}
PCT = {"crit","critdmg","dodge"}

def rar_badge(r):
    return f'<span class="rb" style="background:{RARITY_COL.get(r,"#9aa6b8")}">{esc(RARITY_VI.get(r,r))}</span>'
def elem_badge(e):
    if not e: return ""
    return f'<span class="eb" style="color:{ELEM_COL.get(e,"#9aa6b8")};border-color:{ELEM_COL.get(e,"#9aa6b8")}55">{esc(e)}</span>'
def stats_str(st):
    out=[]
    for k in ["hp","atk","def","spd","crit","critdmg","dodge","acc"]:
        v=st.get(k,0)
        if v: out.append(f'<span class="st">{k.upper()} {v}{"%" if k in PCT else ""}</span>')
    return " ".join(out) if out else '<span class="dim">—</span>'

# ---------- shared CSS / chrome ----------
CSS = """
:root{--bg:#0f1115;--bg2:#161a22;--bg3:#1d2330;--card:#1a1f2b;--line:#2a3242;--txt:#e6e9ef;
--mut:#9aa6b8;--dim:#6b7689;--acc:#7c5cff;--acc2:#23d0a3;--radius:13px;--maxw:1180px;}
*{box-sizing:border-box}html{scroll-behavior:smooth}
body{margin:0;background:linear-gradient(180deg,#0c0e13,#0f1115 220px);color:var(--txt);
font:14.5px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}
a{color:var(--acc2);text-decoration:none}a:hover{text-decoration:underline}
code{background:var(--bg3);padding:.1em .4em;border-radius:5px;font-size:.85em;font-family:ui-monospace,Menlo,Consolas,monospace;color:#cfe8ff}
.top{position:sticky;top:0;z-index:20;background:rgba(12,14,19,.92);backdrop-filter:blur(8px);
border-bottom:1px solid var(--line);padding:11px 22px;display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.top .home{font-weight:800;margin-right:10px;color:var(--txt)}.top .home b{color:var(--acc)}
.top a{color:var(--mut);padding:5px 11px;border-radius:8px;font-size:13px}
.top a:hover{background:var(--bg3);color:var(--txt);text-decoration:none}
.top a.cur{background:var(--acc);color:#0b0d11;font-weight:700}
.wrap{max-width:var(--maxw);margin:0 auto;padding:26px 22px 120px}
h1{font-size:25px;margin:0 0 4px;letter-spacing:-.3px}h1 .m{color:var(--acc)}
.sub{color:var(--mut);margin:0 0 18px;font-size:14px}
h2{font-size:19px;margin:34px 0 10px;padding-bottom:8px;border-bottom:2px solid var(--acc);display:flex;gap:8px;align-items:center}
h3{font-size:16px;margin:20px 0 6px;border-left:3px solid var(--acc2);padding-left:9px}
p{color:var(--mut)}.lead{color:var(--mut);margin:.2em 0 1em}
table{width:100%;border-collapse:collapse;margin:8px 0;font-size:13px;background:var(--card);border:1px solid var(--line);border-radius:var(--radius);overflow:hidden}
th,td{text-align:left;padding:8px 11px;border-bottom:1px solid var(--line);vertical-align:top}
th{background:var(--bg3);font-size:12px;position:sticky;top:52px;z-index:5}
tr:last-child td{border-bottom:none}td.c,th.c{text-align:center}
.rb{font-weight:700;font-size:11px;padding:2px 8px;border-radius:5px;color:#0b0d11;white-space:nowrap}
.eb{font-weight:600;font-size:11px;padding:1px 7px;border:1px solid;border-radius:20px;white-space:nowrap}
.st{display:inline-block;background:var(--bg3);border:1px solid var(--line);color:#bcd;font-size:11px;padding:1px 6px;border-radius:5px;margin:1px}
.dim{color:var(--dim)}.ab{color:var(--txt);font-weight:600}.abd{color:var(--mut);font-size:12.5px}
.tag{display:inline-block;font-size:10.5px;padding:1px 7px;border-radius:20px;background:var(--bg3);color:var(--mut);border:1px solid var(--line)}
.tag.pas{color:#9cf0d9;border-color:#1f5a4a}.tag.act{color:#ffd0a8;border-color:#6b4a2a}
.bar{position:sticky;top:52px;z-index:10;background:rgba(15,17,21,.96);border:1px solid var(--line);border-radius:var(--radius);
padding:11px 13px;margin:6px 0 14px;display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.bar input,.bar select{background:var(--bg3);border:1px solid var(--line);color:var(--txt);border-radius:8px;padding:6px 9px;font-size:13px}
.bar input[type=text]{min-width:190px}
.fb{background:var(--bg3);border:1px solid var(--line);color:var(--mut);border-radius:8px;padding:5px 11px;font-size:12.5px;cursor:pointer}
.fb:hover{color:var(--txt)}.fb.on{background:var(--acc);color:#0b0d11;border-color:var(--acc);font-weight:700}
.cnt{color:var(--dim);font-size:12px;margin-left:auto}
.cards{display:grid;gap:14px;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));margin:10px 0}
.card{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);padding:15px 16px}
.card h4{margin:0 0 4px;font-size:15px}.card .meta{font-size:11.5px;color:var(--dim);margin-bottom:8px}
.kv{display:flex;flex-wrap:wrap;gap:5px;margin:6px 0}.kv span{font-size:11px;background:var(--bg3);border:1px solid var(--line);padding:2px 8px;border-radius:6px;color:var(--mut)}
.note{background:#1a2030;border-left:3px solid var(--acc);border-radius:0 10px 10px 0;padding:11px 15px;color:var(--mut);font-size:13px;margin:12px 0}
.note b{color:var(--txt)}
.sum{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));margin:10px 0}
.sum .b{background:var(--card);border:1px solid var(--line);border-radius:11px;padding:11px 13px;text-align:center}
.sum .b b{display:block;font-size:20px;color:var(--txt)}.sum .b span{font-size:11.5px;color:var(--dim)}
.boss{border-left:3px solid #ff7a45}.mech{margin:4px 0;font-size:12.5px}.mech b{color:#ffb88a}
.chap{background:var(--bg2);border:1px solid var(--line);border-radius:var(--radius);padding:6px 16px 14px;margin:14px 0}
.hide{display:none!important}
footer{border-top:1px solid var(--line);color:var(--dim);font-size:12px;padding:20px 22px;max-width:var(--maxw);margin:0 auto}
"""

NAV = [("GDD.html","🏠 Overview"),("bodyparts.html","🧬 Bodyparts"),
       ("buildings.html","🏠 Buildings"),("campaign.html","⚔️ Campaign & Enemies"),
       ("artifacts.html","🔱 Artifacts"),("signatures.html","✨ Signatures"),
       ("ultimates.html","⚡ Ultimates"),("economy.html","💰 Economy"),
       ("liveops.html","📅 LiveOps")]

def page(title, cur, body, extra_js=""):
    nav="".join(f'<a href="{h}" class="{"cur" if h==cur else ""}">{esc(t)}</a>' for h,t in NAV)
    return f"""<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0"><title>{esc(title)}</title>
<style>{CSS}</style></head><body>
<div class="top"><span class="home"><b>MUTANT</b> ANIMAL</span>{nav}</div>
<div class="wrap">{body}</div>
<footer>Mutant Animal — GDD chi tiết · dữ liệu sinh từ <code>data/*.json</code> · số liệu first-pass.</footer>
{extra_js}</body></html>"""

def write(path, content):
    open(path,"w",encoding="utf-8").write(content)
    print("wrote", os.path.relpath(path, ROOT), f"({len(content):,} bytes)")

# ================= BODYPARTS =================
def build_bodyparts():
    files=["mammal","avian","reptile","aquatic","insectoid","aberrant"]
    allp=[]
    for c in files:
        d=load(f"bodyparts_{c}.json")
        for p in d["parts"]: allp.append(p)
    # summary
    by_class={c:0 for c in files}; by_rar={r:0 for r in RARITY_ORDER}
    for p in allp:
        by_class[p["class"]]=by_class.get(p["class"],0)+1
        by_rar[p["rarity"]]=by_rar.get(p["rarity"],0)+1
    sumcards="".join(f'<div class="b"><b>{by_class[c]}</b><span>{CLASS_EMOJI[c]} {CLASS_VI[c]}</span></div>' for c in files)
    sumcards+=f'<div class="b"><b>{len(allp)}</b><span>TỔNG</span></div>'
    rarbtns="".join(f'<button class="fb" data-f="rarity" data-v="{r}" onclick="tg(this)">{RARITY_VI[r]} ({by_rar[r]})</button>' for r in RARITY_ORDER)
    classbtns='<button class="fb on" data-f="class" data-v="" onclick="tg(this)">Tất cả</button>'+\
        "".join(f'<button class="fb" data-f="class" data-v="{c}" onclick="tg(this)">{CLASS_EMOJI[c]} {CLASS_VI[c]}</button>' for c in files)
    slotopt='<option value="">— Slot —</option>'+"".join(f'<option value="{s}">{SLOT_VI[s]}</option>' for s in SLOTS)
    # rows
    rows=[]
    order={c:i for i,c in enumerate(files)}
    allp.sort(key=lambda p:(order[p["class"]], SLOTS.index(p["slot"]) if p["slot"] in SLOTS else 9, RARITY_ORDER.index(p["rarity"]) if p["rarity"] in RARITY_ORDER else 9))
    for p in allp:
        atype=p.get("ability_type","passive")
        tagc="act" if atype=="active" else "pas"
        st=p.get("set_tag")
        setbadge=f' <span class="tag">⛓ {esc(st)}</span>' if st else ""
        search=f'{p["name"]} {p["id"]} {p.get("ability_name","")} {p.get("species_origin","")}'.lower()
        rows.append(
            f'<tr data-class="{p["class"]}" data-slot="{p["slot"]}" data-rarity="{p["rarity"]}" data-s="{esc(search)}">'
            f'<td>{CLASS_EMOJI[p["class"]]} <b>{esc(p["name"])}</b><div class="dim" style="font-size:11px">{esc(p["id"])} · {esc(p.get("species_origin",""))}</div></td>'
            f'<td>{esc(SLOT_VI.get(p["slot"],p["slot"]))}</td>'
            f'<td>{rar_badge(p["rarity"])}</td>'
            f'<td>{elem_badge(p.get("element"))}</td>'
            f'<td>{stats_str(p.get("stats",{}))}</td>'
            f'<td><span class="tag {tagc}">{atype}</span> <span class="ab">{esc(p.get("ability_name",""))}</span>{setbadge}'
            f'<div class="abd">{esc(p.get("ability_desc",""))}</div></td></tr>')
    body=f"""<h1><span class="m">Bodypart</span> Library — 396 part</h1>
<p class="sub">6 class × 66 part, mỗi part có stat + element + 1 skill/passive riêng. Lọc theo class/slot/rarity hoặc gõ tìm tên/ability.</p>
<div class="sum">{sumcards}</div>
<div class="bar">
<input type="text" id="q" placeholder="🔍 tìm tên / id / ability..." oninput="apply()">
<select id="slot" onchange="apply()">{slotopt}</select>
{rarbtns}
<button class="fb" onclick="clr()">✕ reset</button>
<span class="cnt" id="cnt"></span></div>
<div style="margin:0 0 10px">{classbtns}</div>
<table><thead><tr><th>Part</th><th>Slot</th><th>Rarity</th><th>Element</th><th>Stats</th><th>Skill / Passive</th></tr></thead>
<tbody id="tb">{''.join(rows)}</tbody></table>"""
    js="""<script>
var F={class:"",rarity:""};
function tg(b){var f=b.dataset.f,v=b.dataset.v;
 if(f==='class'){F.class=v;document.querySelectorAll('[data-f=class]').forEach(x=>x.classList.toggle('on',x.dataset.v===v));}
 else{F[f]=(F[f]===v)?"":v;document.querySelectorAll('[data-f='+f+']').forEach(x=>x.classList.toggle('on',x.dataset.v===F[f]&&F[f]!==""));}
 apply();}
function clr(){F={class:"",rarity:""};document.getElementById('q').value="";document.getElementById('slot').value="";
 document.querySelectorAll('.fb').forEach(x=>x.classList.remove('on'));
 document.querySelector('[data-f=class][data-v=""]').classList.add('on');apply();}
function apply(){var q=document.getElementById('q').value.toLowerCase().trim();var sl=document.getElementById('slot').value;
 var n=0,rows=document.querySelectorAll('#tb tr');
 rows.forEach(r=>{var ok=(!F.class||r.dataset.class===F.class)&&(!F.rarity||r.dataset.rarity===F.rarity)
   &&(!sl||r.dataset.slot===sl)&&(!q||r.dataset.s.indexOf(q)>=0);
   r.classList.toggle('hide',!ok);if(ok)n++;});
 document.getElementById('cnt').textContent=n+' / '+rows.length+' part';}
apply();</script>"""
    write(os.path.join(ROOT,"bodyparts.html"), page("Bodypart Library — Mutant Animal","bodyparts.html",body,js))
    return allp

# ================= BUILDINGS =================
def fmt_cost(d):
    if not d: return '<span class="dim">free</span>'
    return ", ".join(f"{esc(k)} {v:,}" if isinstance(v,(int,float)) else f"{esc(k)} {esc(v)}" for k,v in d.items())

def build_buildings():
    d=load("buildings.json")
    cards=[]
    for b in d["buildings"]:
        lt="".join(f'<tr><td class="c">{esc(r["level"])}</td><td>{esc(r["effect"])}</td><td>{fmt_cost(r.get("cost",{}))}</td></tr>' for r in b.get("level_table",[]))
        fu="".join(f'<li><b>Lv{esc(f["level"])}</b> — {esc(f["unlock"])}</li>' for f in b.get("feature_unlocks",[]))
        cards.append(f"""<div class="card" style="grid-column:1/-1">
<h4>{esc(b["name"])} <span class="dim" style="font-size:12px">({esc(b["id"])})</span></h4>
<div class="meta">{esc(b.get("category",""))} · pillar {esc(b.get("pillar",""))} · max Lv {esc(b.get("max_level",""))}</div>
<p style="margin:.2em 0 .6em">{esc(b.get("description",""))}</p>
<div class="kv"><span>🔓 unlock: {esc(b.get("unlock",""))}</span><span>⚙️ produces: {esc(b.get("produces",""))}</span><span>📈 {esc(b.get("upgrade_cost_formula",""))}</span></div>
<table><thead><tr><th class="c">Lv</th><th>Hiệu lực</th><th>Cost nâng</th></tr></thead><tbody>{lt}</tbody></table>
{('<h3 style="font-size:13px">Feature unlocks</h3><ul>'+fu+'</ul>') if fu else ''}
{('<div class="note">'+esc(b.get("notes",""))+'</div>') if b.get("notes") else ''}
</div>""")
    body=f"""<h1><span class="m">Buildings</span> — Nest ({len(d["buildings"])})</h1>
<p class="sub">{esc(d.get("overview",""))}</p>
<div class="cards">{''.join(cards)}</div>"""
    write(os.path.join(ROOT,"buildings.html"), page("Buildings — Mutant Animal","buildings.html",body))
    return d

# ================= CAMPAIGN + BESTIARY =================
def fmt_rewards(d):
    if not d: return '<span class="dim">—</span>'
    parts=[]
    for k,v in d.items():
        if isinstance(v,dict): parts.append(f'{esc(k)}: '+", ".join(f"{esc(kk)} {vv}" for kk,vv in v.items()))
        elif isinstance(v,list): parts.append(f'{esc(k)}: '+", ".join(esc(x) for x in v))
        else: parts.append(f"{esc(k)} {esc(v)}")
    return " · ".join(parts)

def build_campaign():
    d=load("campaign.json")
    enemies=d["bestiary"]["enemies"]; bosses=d["bestiary"]["bosses"]; chapters=d["chapters"]
    name_of={e["id"]:e["name"] for e in enemies}
    bname_of={b["id"]:b["name"] for b in bosses}
    # bestiary enemies table
    erows=[]
    for e in enemies:
        bs=e.get("base_stats",{})
        bstr=" ".join(f'<span class="st">{k.upper()} {v}</span>' for k,v in bs.items())
        ab=e.get("ability",{})
        erows.append(f'<tr data-s="{esc((e["name"]+" "+e.get("classes_theme","")+" "+ab.get("name","")).lower())}">'
            f'<td><b>{esc(e["name"])}</b><div class="dim" style="font-size:11px">{esc(e["id"])} · {esc(e.get("classes_theme",""))}</div></td>'
            f'<td><span class="tag">{esc(e.get("role",""))}</span></td><td>{elem_badge(e.get("element"))}</td>'
            f'<td class="dim">Ch {", ".join(str(x) for x in e.get("chapters",[]))}</td>'
            f'<td>{bstr}</td><td><span class="ab">{esc(ab.get("name",""))}</span><div class="abd">{esc(ab.get("desc",""))}</div></td></tr>')
    # bosses
    bcards=[]
    for b in bosses:
        st=b.get("stats",{})
        bstr=" ".join(f'<span class="st">{k.upper()} {v:,}</span>' if isinstance(v,(int,float)) else f'<span class="st">{k.upper()} {esc(v)}</span>' for k,v in st.items())
        mech="".join(f'<div class="mech"><b>{esc(m.get("name",""))}:</b> {esc(m.get("desc",""))}</div>' for m in b.get("mechanics",[]))
        bcards.append(f"""<div class="card boss">
<h4>👑 {esc(b["name"])} <span class="dim" style="font-size:12px">· Ch {esc(b.get("chapter",""))}</span></h4>
<div class="meta">{elem_badge(b.get("element"))} &nbsp; recommended power: {esc(b.get("recommended_power",""))}</div>
<div class="kv">{bstr}</div>{mech}
<div class="note" style="border-color:#23d0a3">💡 <b>Counter:</b> {esc(b.get("counter_tip",""))}</div>
<div class="dim" style="font-size:12px">🎁 {fmt_rewards(b.get("rewards") if isinstance(b.get("rewards"),dict) else {"reward":", ".join(map(str,b.get("rewards",[])))})}</div>
</div>""")
    # chapters
    chaps=[]
    for c in chapters:
        srows=[]
        for s in c["stages"]:
            if s.get("is_boss"):
                tgt=f'👑 {esc(bname_of.get(s.get("boss"),s.get("boss","")))}'
            else:
                tgt=", ".join(esc(name_of.get(en,en)) for en in s.get("enemies",[]))
            unlk=f' <span class="tag" style="color:#9cf0d9">🔓 {esc(s["unlock"])}</span>' if s.get("unlock") else ""
            srows.append(f'<tr{" class=boss" if s.get("is_boss") else ""}>'
                f'<td class="c"><b>{esc(s["id"])}</b></td><td>{esc(s.get("name",""))}{unlk}</td>'
                f'<td class="c">{esc(s.get("waves",""))}</td><td>{tgt}</td>'
                f'<td class="c">{esc(s.get("power_req",""))}</td><td class="dim">{fmt_rewards(s.get("rewards",{}))}</td></tr>')
        unlocks=" ".join(f'<span class="tag" style="color:#9cf0d9">🔓 {esc(u)}</span>' for u in c.get("unlocks",[]))
        chaps.append(f"""<div class="chap">
<h2 style="border:none;margin:10px 0 2px">Chương {esc(c["chapter"])} · {esc(c["name"])} &nbsp;{elem_badge(c.get("element_focus"))}</h2>
<p class="lead" style="margin:.2em 0">{esc(c.get("theme",""))} <br><i>{esc(c.get("narrative",""))}</i></p>
<div style="margin:6px 0">{unlocks}</div>
<table><thead><tr><th class="c">Stage</th><th>Tên</th><th class="c">Wave</th><th>Địch / Boss</th><th class="c">Power</th><th>Reward</th></tr></thead>
<tbody>{''.join(srows)}</tbody></table></div>""")
    body=f"""<h1><span class="m">Campaign</span> & Bestiary</h1>
<p class="sub">{esc(d.get("overview",""))}</p>
<div class="sum"><div class="b"><b>{len(chapters)}</b><span>Chương</span></div>
<div class="b"><b>{sum(len(c["stages"]) for c in chapters)}</b><span>Stage</span></div>
<div class="b"><b>{len(enemies)}</b><span>Enemy</span></div>
<div class="b"><b>{len(bosses)}</b><span>Boss</span></div></div>
<h2>👑 Bosses</h2><div class="cards">{''.join(bcards)}</div>
<h2>🐾 Bestiary — Enemies</h2>
<div class="bar"><input type="text" id="q" placeholder="🔍 tìm enemy / ability..." oninput="ef()"><span class="cnt" id="cnt"></span></div>
<table><thead><tr><th>Enemy</th><th>Role</th><th>Element</th><th>Chương</th><th>Stats</th><th>Ability</th></tr></thead>
<tbody id="eb">{''.join(erows)}</tbody></table>
<h2>🗺️ Level Design — 10 Chương</h2>{''.join(chaps)}"""
    js="""<script>function ef(){var q=document.getElementById('q').value.toLowerCase().trim();var n=0,rs=document.querySelectorAll('#eb tr');
rs.forEach(r=>{var ok=!q||r.dataset.s.indexOf(q)>=0;r.classList.toggle('hide',!ok);if(ok)n++;});
document.getElementById('cnt').textContent=n+' / '+rs.length;}ef();</script>"""
    write(os.path.join(ROOT,"campaign.html"), page("Campaign & Bestiary — Mutant Animal","campaign.html",body,js))
    return d

# ================= ARTIFACTS =================
def build_artifacts():
    d=load("artifacts.json")
    arts=d["artifacts"]; sets=d["sets"]; ov=d.get("overview",{})
    setname={s["id"]:s["name"] for s in sets}
    by_rar={r:0 for r in RARITY_ORDER}
    for a in arts: by_rar[a["rarity"]]=by_rar.get(a["rarity"],0)+1
    cats=sorted(set(a.get("category","") for a in arts))
    # overview
    ovhtml=""
    if isinstance(ov,dict):
        ovhtml="".join(f'<div class="card"><h4>{esc(k.replace("_"," ").title())}</h4><p style="margin:0;font-size:13px">{esc(v) if not isinstance(v,list) else ", ".join(map(esc,v))}</p></div>' for k,v in ov.items())
    # sets
    scards=[]
    for s in sets:
        if not (s.get("bonus_2") or s.get("bonus_4")): continue
        pcs=" ".join(f'<span class="tag">{esc(p)}</span>' for p in s.get("pieces",[]))
        scards.append(f"""<div class="card"><h4>⛓ {esc(s["name"])} {elem_badge(s.get("element"))}</h4>
<div class="meta">{len(s.get("pieces",[]))} mảnh · {esc(s["id"])}</div>
<div class="mech"><b>2-piece:</b> {esc(s.get("bonus_2","—"))}</div>
<div class="mech"><b>4-piece:</b> {esc(s.get("bonus_4","—"))}</div>
<div class="kv" style="margin-top:8px">{pcs}</div></div>""")
    # artifact rows
    arts.sort(key=lambda a:(RARITY_ORDER.index(a["rarity"]) if a["rarity"] in RARITY_ORDER else 9, a.get("set") or "zzz"))
    rows=[]
    for a in arts:
        setb=f'<span class="tag">⛓ {esc(setname.get(a.get("set"),a.get("set")))}</span>' if a.get("set") else ""
        search=f'{a["name"]} {a["id"]} {a.get("effect","")} {a.get("set","")}'.lower()
        rows.append(f'<tr data-rarity="{a["rarity"]}" data-cat="{esc(a.get("category",""))}" data-s="{esc(search)}">'
            f'<td><b>{esc(a["name"])}</b><div class="dim" style="font-size:11px">{esc(a["id"])}</div></td>'
            f'<td>{rar_badge(a["rarity"])}</td><td><span class="tag">{esc(a.get("category",""))}</span></td>'
            f'<td>{elem_badge(a.get("element"))}</td>'
            f'<td class="abd"><b style="color:#bcd">{esc(a.get("main_stat",""))}</b><br>{esc(a.get("effect",""))}{(" "+setb) if setb else ""}'
            f'<div class="dim" style="font-size:11px">max Lv {esc(a.get("max_level",""))} · {esc(a.get("source",""))}</div></td></tr>')
    rarbtns="".join(f'<button class="fb" data-f="rarity" data-v="{r}" onclick="tg(this)">{RARITY_VI[r]} ({by_rar[r]})</button>' for r in RARITY_ORDER)
    catopt='<option value="">— Category —</option>'+"".join(f'<option value="{esc(c)}">{esc(c)}</option>' for c in cats)
    body=f"""<h1><span class="m">Artifact</span> System — 100 item · {len(sets)} set</h1>
<p class="sub">Relic trang bị tăng stat/hiệu ứng, theo bộ (set bonus 2/4 mảnh), nâng cấp được — giống hệ Artifact của Mutant Llama.</p>
<div class="cards">{ovhtml}</div>
<div class="sum">{''.join(f'<div class="b"><b>{by_rar[r]}</b><span>{RARITY_VI[r]}</span></div>' for r in RARITY_ORDER)}<div class="b"><b>{len(arts)}</b><span>TỔNG</span></div></div>
<h2>⛓ Sets &amp; Set Bonus</h2><div class="cards">{''.join(scards)}</div>
<h2>🔱 Toàn bộ Artifact</h2>
<div class="bar"><input type="text" id="q" placeholder="🔍 tìm tên / effect / set..." oninput="apply()">
<select id="cat" onchange="apply()">{catopt}</select>{rarbtns}
<button class="fb" onclick="clr()">✕ reset</button><span class="cnt" id="cnt"></span></div>
<table><thead><tr><th>Artifact</th><th>Rarity</th><th>Category</th><th>Element</th><th>Stat &amp; Effect</th></tr></thead>
<tbody id="tb">{''.join(rows)}</tbody></table>"""
    js="""<script>var F={rarity:""};
function tg(b){var f=b.dataset.f,v=b.dataset.v;F[f]=(F[f]===v)?"":v;
 document.querySelectorAll('[data-f='+f+']').forEach(x=>x.classList.toggle('on',x.dataset.v===F[f]&&F[f]!==""));apply();}
function clr(){F={rarity:""};document.getElementById('q').value="";document.getElementById('cat').value="";
 document.querySelectorAll('.fb').forEach(x=>x.classList.remove('on'));apply();}
function apply(){var q=document.getElementById('q').value.toLowerCase().trim();var ct=document.getElementById('cat').value;
 var n=0,rs=document.querySelectorAll('#tb tr');
 rs.forEach(r=>{var ok=(!F.rarity||r.dataset.rarity===F.rarity)&&(!ct||r.dataset.cat===ct)&&(!q||r.dataset.s.indexOf(q)>=0);
  r.classList.toggle('hide',!ok);if(ok)n++;});
 document.getElementById('cnt').textContent=n+' / '+rs.length+' artifact';}apply();</script>"""
    write(os.path.join(ROOT,"artifacts.html"), page("Artifact System — Mutant Animal","artifacts.html",body,js))
    return d

# ================= MARKDOWN cho AI =================
def md_table(headers, rows):
    out="| "+" | ".join(headers)+" |\n|"+"|".join("---" for _ in headers)+"|\n"
    for r in rows: out+="| "+" | ".join(str(x).replace("\n"," ").replace("|","\\|") for x in r)+" |\n"
    return out

def build_md(allp, bdata, cdata, adata):
    # 14 bodyparts
    s="# 14 — Bodypart Library (396 part)\n\n> Sinh tự động từ `data/bodyparts_*.json`. Bản trực quan: [bodyparts.html](../bodyparts.html).\n\n"
    files=["mammal","avian","reptile","aquatic","insectoid","aberrant"]
    for c in files:
        ps=[p for p in allp if p["class"]==c]
        s+=f"\n## {CLASS_VI[c]} ({len(ps)})\n\n"
        for sl in SLOTS:
            sp=[p for p in ps if p["slot"]==sl]
            if not sp: continue
            s+=f"\n### {SLOT_VI[sl]}\n\n"
            rows=[]
            for p in sorted(sp,key=lambda p:RARITY_ORDER.index(p["rarity"]) if p["rarity"] in RARITY_ORDER else 9):
                st={k:v for k,v in p.get("stats",{}).items() if v}
                ststr=", ".join(f"{k} {v}{'%' if k in PCT else ''}" for k,v in st.items())
                rows.append([p["id"],p["name"],RARITY_VI.get(p["rarity"],p["rarity"]),p.get("element",""),ststr,
                             p.get("ability_type",""),p.get("ability_name",""),p.get("ability_desc",""),p.get("set_tag") or ""])
            s+=md_table(["id","name","rarity","element","stats","type","ability","mô tả","set"],rows)+"\n"
    write(os.path.join(DOCS,"14-bodypart-library.md"), s)

    # 15 buildings
    s="# 15 — Buildings (chi tiết)\n\n> Sinh từ `data/buildings.json`. Trực quan: [buildings.html](../buildings.html).\n\n"+bdata.get("overview","")+"\n"
    for b in bdata["buildings"]:
        s+=f"\n## {b['name']} (`{b['id']}`)\n\n- **Category/Pillar:** {b.get('category')} / {b.get('pillar')}  |  **Max Lv:** {b.get('max_level')}\n"
        s+=f"- **Unlock:** {b.get('unlock')}  |  **Produces:** {b.get('produces')}\n- **Cost formula:** {b.get('upgrade_cost_formula')}\n\n{b.get('description','')}\n\n"
        rows=[[r["level"],r["effect"],fmt_cost_md(r.get("cost",{}))] for r in b.get("level_table",[])]
        s+=md_table(["Lv","Hiệu lực","Cost"],rows)
        if b.get("feature_unlocks"):
            s+="\n**Feature unlocks:** "+"; ".join(f"Lv{f['level']}: {f['unlock']}" for f in b["feature_unlocks"])+"\n"
        if b.get("notes"): s+=f"\n> {b['notes']}\n"
    write(os.path.join(DOCS,"15-buildings-detail.md"), s)

    # 16 campaign
    en=cdata["bestiary"]["enemies"]; bo=cdata["bestiary"]["bosses"]; ch=cdata["chapters"]
    name_of={e["id"]:e["name"] for e in en}; bname={b["id"]:b["name"] for b in bo}
    s="# 16 — Campaign & Bestiary\n\n> Sinh từ `data/campaign.json`. Trực quan: [campaign.html](../campaign.html).\n\n"+cdata.get("overview","")+"\n\n## Bosses\n\n"
    for b in bo:
        s+=f"### 👑 {b['name']} (Ch {b.get('chapter')}, {b.get('element')}) — rec.power {b.get('recommended_power')}\n\n"
        s+="- Stats: "+", ".join(f"{k} {v}" for k,v in b.get("stats",{}).items())+"\n"
        for m in b.get("mechanics",[]): s+=f"- **{m.get('name')}:** {m.get('desc')}\n"
        s+=f"- 💡 Counter: {b.get('counter_tip','')}\n\n"
    s+="## Enemies\n\n"
    rows=[[e["id"],e["name"],e.get("role"),e.get("element"),",".join(map(str,e.get("chapters",[]))),
           ", ".join(f"{k} {v}" for k,v in e.get("base_stats",{}).items()),
           e.get("ability",{}).get("name",""),e.get("ability",{}).get("desc","")] for e in en]
    s+=md_table(["id","name","role","element","chương","stats","ability","mô tả"],rows)
    s+="\n## Chương\n\n"
    for c in ch:
        s+=f"\n### Chương {c['chapter']} — {c['name']} ({c.get('element_focus')})\n\n{c.get('theme','')}\n\n_{c.get('narrative','')}_\n\nUnlocks: {', '.join(c.get('unlocks',[]))}\n\n"
        rows=[]
        for st in c["stages"]:
            tgt=("👑 "+bname.get(st.get("boss"),st.get("boss",""))) if st.get("is_boss") else ", ".join(name_of.get(x,x) for x in st.get("enemies",[]))
            rows.append([st["id"],st.get("name",""),st.get("waves",""),tgt,st.get("power_req",""),fmt_rewards_md(st.get("rewards",{})),st.get("unlock") or ""])
        s+=md_table(["stage","tên","wave","địch/boss","power","reward","unlock"],rows)
    write(os.path.join(DOCS,"16-campaign-bestiary.md"), s)

    # 17 artifacts
    s="# 17 — Artifact System (100 item)\n\n> Sinh từ `data/artifacts.json`. Trực quan: [artifacts.html](../artifacts.html).\n\n"
    ov=adata.get("overview",{})
    if isinstance(ov,dict):
        for k,v in ov.items(): s+=f"- **{k}:** {v if not isinstance(v,list) else ', '.join(map(str,v))}\n"
    s+="\n## Sets\n\n"
    for st in adata["sets"]:
        if not (st.get("bonus_2") or st.get("bonus_4")): continue
        s+=f"### ⛓ {st['name']} ({st.get('element')})\n- 2-pc: {st.get('bonus_2','')}\n- 4-pc: {st.get('bonus_4','')}\n- Pieces: {', '.join(st.get('pieces',[]))}\n\n"
    s+="## Artifacts\n\n"
    setname={x["id"]:x["name"] for x in adata["sets"]}
    rows=[[a["id"],a["name"],RARITY_VI.get(a["rarity"],a["rarity"]),a.get("category"),a.get("element"),
           a.get("main_stat",""),a.get("effect",""),setname.get(a.get("set"),"") if a.get("set") else "",a.get("source","")] for a in adata["artifacts"]]
    s+=md_table(["id","name","rarity","cat","element","main_stat","effect","set","source"],rows)
    write(os.path.join(DOCS,"17-artifact-system.md"), s)

def fmt_cost_md(d):
    if not d: return "free"
    return ", ".join(f"{k} {v}" for k,v in d.items())
def fmt_rewards_md(d):
    if not d: return ""
    out=[]
    for k,v in d.items():
        if isinstance(v,dict): out.append(f"{k}({', '.join(f'{a} {b}' for a,b in v.items())})")
        elif isinstance(v,list): out.append(f"{k}: {', '.join(map(str,v))}")
        else: out.append(f"{k} {v}")
    return "; ".join(out)

# ================= SIGNATURE MUTANTS =================
TIER_ORDER=["early","mid","late","endgame"]
TIER_COL={"early":"#34d27b","mid":"#3da5ff","late":"#b07bff","endgame":"#ff7a45"}
def build_signatures(pidx):
    d=load("signature_mutants.json"); sigs=d["signatures"]
    cnt={t:sum(1 for s in sigs if s["tier"]==t) for t in TIER_ORDER}
    btns="".join(f'<button class="fb" data-v="{t}" onclick="tg(this)">{t.title()} ({cnt.get(t,0)})</button>' for t in TIER_ORDER)
    sigs.sort(key=lambda s:(TIER_ORDER.index(s["tier"]) if s["tier"] in TIER_ORDER else 9, s["name"]))
    cards=[]
    for s in sigs:
        rec="".join(f'<li><span class="dim">{esc(SLOT_VI.get(sl,sl))}:</span> {esc(pidx.get(pid,{}).get("name",pid))} '
                    f'{rar_badge(pidx[pid]["rarity"]) if pid in pidx else ""} '
                    f'<span class="dim" style="font-size:10px">{esc(pid)}</span></li>' for sl,pid in s["recipe"].items())
        ul=s.get("signature_ultimate",{})
        cards.append(f"""<div class="card" data-tier="{s['tier']}">
<h4>✨ {esc(s['name'])} <span class="rb" style="background:{TIER_COL.get(s['tier'],'#9aa6b8')}">{s['tier'].title()}</span></h4>
<div class="meta">{elem_badge(s.get('result_element'))} · {esc(s.get('result_role',''))} · target {esc(s.get('target_rarity',''))} · {esc(s.get('stat_identity',''))}</div>
<p style="font-size:12.5px;margin:.2em 0 .6em"><i>{esc(s.get('flavor',''))}</i></p>
<div class="abd"><b style="color:#bcd">Recipe ({len(s['recipe'])} part):</b><ul style="margin:4px 0 0;padding-left:16px">{rec}</ul></div>
<div class="note" style="margin:8px 0;border-color:#ff7a45"><b>⚡ {esc(ul.get('name',''))}:</b> {esc(ul.get('desc',''))}</div>
<div class="kv"><span>🧬 {esc(s.get('set_synergy',''))}</span></div>
<div class="abd" style="margin-top:6px">🎁 {esc(s.get('unlock_reward',''))}<br>💡 {esc(s.get('breed_hint',''))}</div></div>""")
    body=f"""<h1><span class="m">Signature</span> Mutants — {len(sigs)} công thức</h1>
<p class="sub">{esc(d.get('overview',''))}</p>
<div class="bar">{btns}<button class="fb" onclick="clr()">✕ tất cả</button><span class="cnt" id="cnt"></span></div>
<div class="cards" id="cc">{''.join(cards)}</div>"""
    js="""<script>var T="";
function tg(b){T=(T===b.dataset.v)?"":b.dataset.v;document.querySelectorAll('.fb').forEach(x=>x.classList.toggle('on',x.dataset.v===T&&T!==""));ap();}
function clr(){T="";document.querySelectorAll('.fb').forEach(x=>x.classList.remove('on'));ap();}
function ap(){var n=0,cs=document.querySelectorAll('#cc .card');cs.forEach(c=>{var ok=!T||c.dataset.tier===T;c.classList.toggle('hide',!ok);if(ok)n++;});document.getElementById('cnt').textContent=n+' / '+cs.length;}ap();</script>"""
    write(os.path.join(ROOT,"signatures.html"), page("Signature Mutants — Mutant Animal","signatures.html",body,js))
    m="# 18 — Signature Mutants\n\n> Sinh từ `data/signature_mutants.json`. Trực quan: [signatures.html](../signatures.html).\n\n"+d.get("overview","")+"\n"
    for s in sigs:
        ul=s.get("signature_ultimate",{})
        m+=f"\n## ✨ {s['name']} ({s['tier']}) — {s.get('result_role')}/{s.get('result_element')}\n\n*{s.get('flavor','')}*\n\n"
        m+="- **Recipe:** "+"; ".join(f"{sl}={pidx.get(pid,{}).get('name',pid)} (`{pid}`)" for sl,pid in s['recipe'].items())+"\n"
        m+=f"- **Ultimate — {ul.get('name','')}:** {ul.get('desc','')}\n- **Synergy:** {s.get('set_synergy','')}\n- **Reward:** {s.get('unlock_reward','')}\n- **Breed hint:** {s.get('breed_hint','')}\n"
    write(os.path.join(DOCS,"18-signature-mutants.md"), m)

# ================= ULTIMATE / SET-SKILL =================
def build_ultimates(pidx):
    d=load("ultimates.json"); ov=d.get("overview",{}); sk=d["set_skills"]; fu=d["fusion_ultimates"]
    ovhtml="".join(f'<div class="card"><h4>{esc(k.replace("_"," ").title())}</h4><p style="margin:0;font-size:13px">{esc(v)}</p></div>' for k,v in ov.items())
    scards=[]
    for ss in sk:
        th=ss.get("thresholds",{})
        trows="".join(f'<tr><td class="c"><b>{esc(k)}</b></td><td>{esc(th[k].get("stat_bonus",""))}</td><td class="abd">{esc(th[k].get("effect",""))}</td></tr>' for k in sorted(th,key=lambda x:int(x)))
        su=ss.get("signature_ultimate",{})
        scards.append(f"""<div class="card" style="grid-column:1/-1" data-class="{ss.get('class','')}">
<h4>⛓ {esc(ss['name'])} <span class="dim" style="font-size:12px">({esc(ss['set_tag'])})</span></h4>
<div class="meta">{CLASS_EMOJI.get(ss.get('class'),'')} {esc(CLASS_VI.get(ss.get('class'),ss.get('class','')))} · {elem_badge(ss.get('element'))} · {len(ss.get('member_part_ids',[]))} part</div>
<table><thead><tr><th class="c">Mảnh</th><th>Stat bonus</th><th>Hiệu lực</th></tr></thead><tbody>{trows}</tbody></table>
<div class="note" style="margin-top:8px;border-color:#ff7a45"><b>⚡ {esc(su.get('name',''))}</b> <span class="dim">(energy {esc(su.get('energy',''))} · cd {esc(su.get('cooldown',''))})</span><br>{esc(su.get('desc',''))}</div></div>""")
    fcards=[]
    for f in fu:
        u=f.get("ultimate",{})
        fcards.append(f"""<div class="card"><h4>{elem_badge(f.get('fusion_element'))} {esc(u.get('name',''))}</h4>
<div class="meta">Trigger: {esc(f.get('trigger',''))}</div><p class="abd" style="margin:0">{esc(u.get('desc',''))}</p></div>""")
    classes=[c for c in ["mammal","avian","reptile","aquatic","insectoid","aberrant"] if any(ss.get("class")==c for ss in sk)]
    cbtns='<button class="fb on" data-v="" onclick="tg(this)">Tất cả</button>'+"".join(f'<button class="fb" data-v="{c}" onclick="tg(this)">{CLASS_EMOJI.get(c,"")} {CLASS_VI.get(c,c)}</button>' for c in classes)
    body=f"""<h1><span class="m">Ultimate</span> &amp; Set-Skill System</h1>
<p class="sub">Cách bodypart (theo set_tag) gộp thành ultimate &amp; bonus set của cả con mutant. {len(sk)} set-skill · {len(fu)} fusion ultimate.</p>
<h2>⚙️ Cơ chế</h2><div class="cards">{ovhtml}</div>
<h2>🌀 Fusion Ultimates</h2><div class="cards">{''.join(fcards)}</div>
<h2>⛓ Set-Skill (2/3/4/5 mảnh) + Signature Ultimate</h2><div style="margin:6px 0">{cbtns}</div>
<div class="cards" id="cc">{''.join(scards)}</div>"""
    js="""<script>var C="";
function tg(b){C=b.dataset.v;document.querySelectorAll('.fb').forEach(x=>x.classList.toggle('on',x.dataset.v===C));ap();}
function ap(){var cs=document.querySelectorAll('#cc .card');cs.forEach(c=>{c.classList.toggle('hide',!(!C||c.dataset.class===C));});}ap();</script>"""
    write(os.path.join(ROOT,"ultimates.html"), page("Ultimate & Set-Skill — Mutant Animal","ultimates.html",body,js))
    m="# 19 — Ultimate & Set-Skill System\n\n> Sinh từ `data/ultimates.json`. Trực quan: [ultimates.html](../ultimates.html).\n\n## Cơ chế\n\n"
    for k,v in ov.items(): m+=f"- **{k}:** {v}\n"
    m+="\n## Fusion Ultimates\n\n"
    for f in fu:
        u=f.get("ultimate",{}); m+=f"### {f.get('fusion_element')} — {u.get('name','')}\n- Trigger: {f.get('trigger','')}\n- {u.get('desc','')}\n\n"
    m+="## Set-Skills\n\n"
    for ss in sk:
        su=ss.get("signature_ultimate",{}); th=ss.get("thresholds",{})
        m+=f"### ⛓ {ss['name']} ({ss['set_tag']}, {ss.get('class')}/{ss.get('element')})\n\nParts: {', '.join(ss.get('member_part_ids',[]))}\n\n"
        for k in sorted(th,key=lambda x:int(x)): m+=f"- **{k}-pc:** {th[k].get('stat_bonus','')} — {th[k].get('effect','')}\n"
        m+=f"- **⚡ {su.get('name','')}** (energy {su.get('energy','')}, cd {su.get('cooldown','')}): {su.get('desc','')}\n\n"
    write(os.path.join(DOCS,"19-ultimate-system.md"), m)

# ================= ECONOMY =================
TIER_C={"soft":"#34d27b","mid":"#3da5ff","evolution":"#b07bff","premium":"#ff7a45","material":"#ffd23d","meta":"#23d0a3"}
TIER_ORD={"soft":0,"mid":1,"evolution":2,"premium":3,"material":4,"meta":5}
def build_economy():
    d=load("economy.json"); curs=d["currencies"]; tiers=d["tiers"]
    okc=sum(1 for c in curs if len(c.get("sources",[]))>=1 and len(c.get("sinks",[]))>=1)
    bok=okc==len(curs)
    banner=(f'<div class="note" style="border-color:{"#23d0a3" if bok else "#ff5c8a"}">{"✅" if bok else "❌"} '
            f'<b>Audit:</b> {okc}/{len(curs)} currency có đủ <b>source + sink</b>. '
            f'{"Tất cả hợp lệ — 0 lỗi." if bok else "CÓ LỖI — xem cột ✓."} '
            f'(Verify đầy đủ: <code>python3 audit_economy.py</code> → <a href="docs/23-economy-audit.md">docs/23</a>.)</div>')
    tcards="".join(f'<div class="card"><h4><span class="rb" style="background:{TIER_C.get(t["id"],"#9aa6b8")}">{esc(t["name"])}</span></h4>'
        f'<p style="font-size:13px">{esc(t["role"])}<br><span class="dim">Intent:</span> {esc(t["design_intent"])}</p>'
        f'<div class="kv">{"".join(f"<span>{esc(s)}</span>" for s in t.get("systems",[]))}</div></div>' for t in tiers)
    def lst(items):
        return "<ul style='margin:0;padding-left:15px'>"+"".join(f"<li><b style='color:#bcd'>{esc(i['system'])}</b>: {esc(i.get('method',''))}</li>" for i in items)+"</ul>"
    rows=[]
    for c in sorted(curs,key=lambda c:TIER_ORD.get(c["tier"],9)):
        ok=len(c.get("sources",[]))>=1 and len(c.get("sinks",[]))>=1
        rows.append(f'<tr><td>{c.get("icon","")} <b>{esc(c["name"])}</b><div class="dim" style="font-size:11px">{esc(c["id"])}{" · 💎premium" if c.get("premium") else ""}</div></td>'
            f'<td><span class="rb" style="background:{TIER_C.get(c["tier"],"#9aa6b8")}">{esc(c["tier"])}</span></td>'
            f'<td>{esc(c.get("coupled_system",""))}<div class="dim" style="font-size:11px">{esc(", ".join(c.get("secondary_systems",[])))}</div></td>'
            f'<td class="abd">{lst(c.get("sources",[]))}</td><td class="abd">{lst(c.get("sinks",[]))}</td>'
            f'<td class="c" style="font-size:18px">{"✅" if ok else "❌"}</td></tr>')
    crows="".join(f'<tr><td><b>{esc(m["system"])}</b></td>'
        f'<td>{(" ".join(f"<span class=tag>{esc(x)}</span>" for x in m.get("produces",[]))) or "<span class=dim>—</span>"}</td>'
        f'<td>{(" ".join(f"<span class=tag>{esc(x)}</span>" for x in m.get("consumes",[]))) or "<span class=dim>—</span>"}</td></tr>' for m in d.get("coupling_map",[]))
    guards="".join(f"<li>{esc(g)}</li>" for g in d.get("inflation_guardrails",[]))
    body=f"""<h1><span class="m">Economy</span> Design — {len(curs)} currency</h1>
<p class="sub">{esc(d.get("overview",""))}</p>{banner}
<h2>📊 Phân cấp Tier</h2><div class="cards">{tcards}</div>
<h2>💱 Bảng currency — Source · Sink · Status</h2>
<table><thead><tr><th>Currency</th><th>Tier</th><th>System gắn kết</th><th>Sources (faucet)</th><th>Sinks (tiêu hao)</th><th class="c">✓</th></tr></thead><tbody>{''.join(rows)}</tbody></table>
<h2>🔗 Coupling Map — System ↔ Currency</h2>
<table><thead><tr><th>System / Tính năng</th><th>Produces (source)</th><th>Consumes (sink)</th></tr></thead><tbody>{crows}</tbody></table>
<h2>🛡️ Inflation Guardrails</h2><ul>{guards}</ul>"""
    write(os.path.join(ROOT,"economy.html"), page("Economy Design — Mutant Animal","economy.html",body))
    m="# 21 — Economy Design\n\n> Sinh từ `data/economy.json`. Trực quan: [economy.html](../economy.html). Audit: `audit_economy.py` → [docs/23](23-economy-audit.md).\n\n"+d.get("overview","")+"\n\n## Tiers\n\n"
    for t in tiers: m+=f"- **{t['name']}** — {t['role']} _(systems: {', '.join(t.get('systems',[]))})_\n"
    m+="\n## Currencies — source + sink\n\n| Currency | Tier | System | Sources | Sinks | OK |\n|---|---|---|---|---|---|\n"
    for c in curs:
        ok=len(c.get("sources",[]))>=1 and len(c.get("sinks",[]))>=1
        m+=f"| {c['name']} (`{c['id']}`) | {c['tier']} | {c.get('coupled_system','')} | {'; '.join(i['system'] for i in c.get('sources',[]))} | {'; '.join(i['system'] for i in c.get('sinks',[]))} | {'✅' if ok else '❌'} |\n"
    m+="\n## Coupling Map\n\n| System | Produces | Consumes |\n|---|---|---|\n"
    for mp in d.get("coupling_map",[]): m+=f"| {mp['system']} | {', '.join(mp.get('produces',[])) or '—'} | {', '.join(mp.get('consumes',[])) or '—'} |\n"
    m+="\n## Guardrails\n\n"+"\n".join(f"- {g}" for g in d.get("inflation_guardrails",[]))
    write(os.path.join(DOCS,"21-economy-design.md"), m)

# ================= LIVEOPS =================
def build_liveops():
    d=load("liveops.json"); layers=d["cadence_layers"]; evs=d["event_types"]; cal=d.get("sample_calendar",{})
    CATC={"Breeding":"#b07bff","Combat":"#ff6b3d","Economy":"#ffd23d","PvP":"#3da5ff","Gacha":"#ff5c8a",
          "Co-op/Combat":"#ff6b3d","Collection":"#23d0a3","Endgame":"#9b6bff","Retention":"#34d27b",
          "Progression":"#3da5ff","Gear":"#ffd23d","Monetization":"#ff7a45"}
    lcards="".join(f'<div class="card"><h4>{esc(l["layer"])}</h4><p style="font-size:12.5px"><span class="dim">Goal:</span> {esc(l["goal"])}</p>'
        f'<ul style="margin:4px 0;padding-left:15px;font-size:12.5px">{"".join(f"<li>{esc(i)}</li>" for i in l.get("items",[]))}</ul></div>' for l in layers)
    def chips(ids,cls): return (" ".join(f'<span class="tag {cls}">{esc(x)}</span>' for x in ids)) or '<span class="dim">—</span>'
    ecards=[]
    for e in evs:
        col=CATC.get(e.get("category"),"#7c5cff")
        ecards.append(f"""<div class="card" style="grid-column:1/-1;border-left:3px solid {col}">
<h4>{esc(e["name"])} <span class="tag">{esc(e.get("category",""))}</span> <span class="dim" style="font-size:12px">· {esc(e.get("cadence",""))} · {esc(e.get("duration",""))}</span></h4>
<p style="margin:.2em 0 .5em">{esc(e.get("description",""))}</p>
<div class="kv"><span>💉 inject: {chips(e.get("injects",[]),"pas")}</span> <span>🔻 sink: {chips(e.get("sinks",[]),"act")}</span></div>
<div class="abd" style="margin-top:6px"><b style="color:#bcd">🎁</b> {esc(", ".join(e.get("rewards",[])))} · <b style="color:#bcd">💰</b> {esc(e.get("monetization",""))} · <b style="color:#bcd">📊</b> {esc(e.get("kpi_focus",""))}</div>
<div class="note" style="margin:8px 0;border-color:#23d0a3"><b>⚖️ Economy:</b> {esc(e.get("economy_role",""))}<br><b>🛡️ Guardrail:</b> {esc(e.get("guardrail",""))}</div></div>""")
    wk="".join(f'<tr><td class="c"><b>Tuần {esc(w["week"])}</b></td><td>{" ".join(f"<span class=tag>{esc(x)}</span>" for x in w["events"])}</td></tr>' for w in cal.get("weeks",[]))
    always=" ".join(f'<span class="tag pas">{esc(x)}</span>' for x in cal.get("always_on",[]))
    kpi=d.get("kpi_targets",{})
    kcards="".join('<div class="card"><h4>'+esc(t)+'</h4><div class="kv">'+"".join(f'<span>{esc(k)}: {esc(v)}</span>' for k,v in obj.items())+'</div></div>' for t,obj in kpi.items())
    prin="".join(f"<li>{esc(p)}</li>" for p in d.get("principles",[]))
    body=f"""<h1><span class="m">LiveOps</span> Plan — {len(evs)} event type</h1>
<p class="sub">{esc(d.get("overview",""))}</p>
<h2>🗓️ 4 tầng nhịp</h2><div class="cards">{lcards}</div>
<h2>🎉 Event Types (inject ↔ sink)</h2><div class="cards">{''.join(ecards)}</div>
<h2>📅 Lịch mẫu 1 tháng</h2><p class="lead">{esc(cal.get("note",""))}</p>
<table><thead><tr><th class="c">Tuần</th><th>Events</th></tr></thead><tbody>{wk}</tbody></table>
<p style="margin-top:8px"><b>Always-on:</b> {always}</p>
<h2>📊 KPI Targets</h2><div class="cards">{kcards}</div>
<h2>📐 Nguyên tắc vận hành</h2><ul>{prin}</ul>"""
    write(os.path.join(ROOT,"liveops.html"), page("LiveOps Plan — Mutant Animal","liveops.html",body))
    m="# 22 — LiveOps Plan\n\n> Sinh từ `data/liveops.json`. Trực quan: [liveops.html](../liveops.html).\n\n"+d.get("overview","")+"\n\n## Tầng nhịp\n\n"
    for l in layers: m+=f"### {l['layer']}\n{l['goal']}\n\n"+"\n".join(f"- {i}" for i in l.get("items",[]))+"\n\n"
    m+="## Event Types\n\n"
    for e in evs:
        m+=f"### {e['name']} ({e.get('category')}) — {e.get('cadence')}, {e.get('duration')}\n\n{e.get('description','')}\n\n"
        m+=f"- **Inject:** {', '.join(e.get('injects',[]))}\n- **Sink:** {', '.join(e.get('sinks',[]))}\n- **Rewards:** {', '.join(e.get('rewards',[]))}\n- **Monetization:** {e.get('monetization','')}\n- **KPI:** {e.get('kpi_focus','')}\n- **Economy role:** {e.get('economy_role','')}\n- **Guardrail:** {e.get('guardrail','')}\n\n"
    m+="## Lịch mẫu 1 tháng\n\n"
    for w in cal.get("weeks",[]): m+=f"- **Tuần {w['week']}:** {', '.join(w['events'])}\n"
    m+=f"- **Always-on:** {', '.join(cal.get('always_on',[]))}\n\n## Nguyên tắc\n\n"+"\n".join(f"- {p}" for p in d.get("principles",[]))
    write(os.path.join(DOCS,"22-liveops-plan.md"), m)

if __name__=="__main__":
    allp=build_bodyparts()
    PIDX={p["id"]:p for p in allp}
    bdata=build_buildings()
    cdata=build_campaign()
    adata=build_artifacts()
    build_signatures(PIDX)
    build_ultimates(PIDX)
    build_economy()
    build_liveops()
    build_md(allp,bdata,cdata,adata)
    print("DONE")
