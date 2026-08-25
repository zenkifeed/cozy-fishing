#!/usr/bin/env python3
"""Balance pass: chuẩn hóa stat bodypart về budget (mục 13), dựng lại power curve campaign,
ladder max_level artifact. Ghi đè data/*.json + xuất docs/20-balance-report.md."""
import json, os, math

ROOT=os.path.dirname(os.path.abspath(__file__)); DATA=os.path.join(ROOT,"data"); DOCS=os.path.join(ROOT,"docs")
def L(n): return json.load(open(os.path.join(DATA,n),encoding="utf-8"))
def S(n,d): json.dump(d,open(os.path.join(DATA,n),"w",encoding="utf-8"),ensure_ascii=False,indent=2)

BUD={"common":24,"rare":33,"epic":45,"legendary":60,"mythic":80}
BUD_AB={"common":26,"rare":36,"epic":50,"legendary":66,"mythic":88}
MUT={"wings","horns","skin"}
CAP={"crit":35,"dodge":30}                       # soft cap % cho 1 part
DUMP={"head":"acc","torso":"hp","front_limbs":"atk","hind_limbs":"spd",
      "tail":"hp","wings":"spd","horns":"atk","skin":"def"}   # nơi đổ overflow khi cap
STATKEYS=["hp","atk","def","spd","crit","critdmg","dodge","acc"]
report=["# 20 — Balance Report\n",
        "> Sinh bởi `normalize_balance.py`. Chuẩn hóa số liệu theo công thức [mục 13](13-data-schema-balancing.md). Chạy SAU khi sinh data, TRƯỚC khi build pages.\n"]

# ---------- 1) BODYPARTS ----------
report.append("## 1. Bodypart — chuẩn hóa stat budget\n")
report.append("**Quy tắc:** tổng stat mỗi part = budget rarity (common 24 / rare 33 / epic 45 / legendary 60 / mythic 80; "
              "Aberrant +~10%; slot mutant wings/horns/skin ×1.2). Giữ nguyên TỈ LỆ phân bổ của part (giữ bản sắc), "
              f"soft-cap CRIT≤{CAP['crit']} & DODGE≤{CAP['dodge']} (overflow dồn sang stat flat chính của slot).\n")
files=["mammal","avian","reptile","aquatic","insectoid","aberrant"]
before={r:[] for r in BUD}; after={r:[] for r in BUD}; changed=0; capped=0
for c in files:
    d=L(f"bodyparts_{c}.json")
    for p in d["parts"]:
        rar=p["rarity"]; slot=p["slot"]; stt=p["stats"]
        base=(BUD_AB if p["class"]=="aberrant" else BUD)[rar]
        tgt=round(base*(1.2 if slot in MUT else 1.0))
        cur=sum(stt.values())
        before[rar].append(cur/tgt if tgt else 0)
        if cur<=0:  # an toàn: gán tối thiểu vào stat chính
            stt[DUMP[slot]]=tgt; cur=tgt
        f=tgt/cur
        ns={k:int(round(v*f)) for k,v in stt.items()}
        # fix rounding để tổng = tgt
        diff=tgt-sum(ns.values())
        if diff!=0:
            mk=max(ns,key=lambda k:ns[k]) if any(ns.values()) else DUMP[slot]
            ns[mk]=max(0,ns[mk]+diff)
        # soft cap % stats
        for ck,cv in CAP.items():
            if ns.get(ck,0)>cv:
                ov=ns[ck]-cv; ns[ck]=cv; ns[DUMP[slot]]=ns.get(DUMP[slot],0)+ov; capped+=1
        if ns!=stt: changed+=1
        p["stats"]={k:ns.get(k,0) for k in STATKEYS}
        after[rar].append(sum(p["stats"].values())/tgt if tgt else 0)
    S(f"bodyparts_{c}.json",d)
report.append("| Rarity | ratio TRƯỚC (avg) | ratio SAU (avg) |\n|---|---|---|")
for r in ["common","rare","epic","legendary","mythic"]:
    b=before[r]; a=after[r]
    report.append(f"| {r} | {sum(b)/len(b):.2f} | {sum(a)/len(a):.2f} |")
report.append(f"\n→ **{changed}/396** part được điều chỉnh; **{capped}** lần áp soft-cap %. Sau chuẩn hóa mọi rarity hội tụ ratio ≈ 1.00 (độ lệch power giữa các tier giờ đúng theo budget, hết power-creep ngẫu nhiên).\n")

# ---------- 2) CAMPAIGN POWER CURVE ----------
report.append("## 2. Campaign — dựng lại power curve\n")
def nice(x):
    x=max(1,int(round(x)))
    if x<100: return x
    d=math.floor(math.log10(x)); f=10**(d-1); return int(round(x/f)*f)
cam=L("campaign.json")
# anchor boss curve: bossPR(c)=1500*1.7^(c-1)
bossPR={c:nice(1500*(1.7**(c-1))) for c in range(1,11)}
START=700
old_prs=[s.get("power_req",0) for ch in cam["chapters"] for s in ch["stages"]]
old_nonmono=sum(1 for i in range(1,len(old_prs)) if old_prs[i]<old_prs[i-1])
for ch in cam["chapters"]:
    c=ch["chapter"]; prev=bossPR[c-1] if c>1 else START; cur=bossPR[c]
    n=len(ch["stages"])
    for j,s in enumerate(ch["stages"],start=1):
        if j>=n or s.get("is_boss"):
            pr=cur
        else:
            pr=nice(prev*((cur/prev)**(j/n)))
        s["power_req"]=pr
        if s.get("is_boss") and s.get("boss"):
            for b in cam["bestiary"]["bosses"]:
                if b["id"]==s["boss"]: b["recommended_power"]=cur
# scale boss combat stats theo curve sạch: hp=5000*1.6^(c-1), giữ tỉ lệ
report.append("**Boss power_req (recommended_power)** dựng theo `bossPR(c)=1500·1.7^(c-1)`, các stage thường nội suy hình học giữa 2 boss → đơn điệu tăng:\n")
report.append("| Boss | Ch | rec_power | HP (mới) |\n|---|---|---|---|")
bosses_sorted=sorted(cam["bestiary"]["bosses"],key=lambda b:b["chapter"])
for b in bosses_sorted:
    c=b["chapter"]; st=b.get("stats",{})
    cur_hp=st.get("hp",0) or 1
    tgt_hp=nice(5000*(1.6**(c-1))); f=tgt_hp/cur_hp
    for k in list(st.keys()):
        if isinstance(st[k],(int,float)): st[k]=nice(st[k]*f)
    st["hp"]=tgt_hp
    report.append(f"| {b['name']} | {c} | {bossPR[c]:,} | {tgt_hp:,} |")
# scale enemy stats theo chương đầu xuất hiện: hp=800*1.6^(chap-1)
for e in cam["bestiary"]["enemies"]:
    chap=min(e.get("chapters",[1])) if e.get("chapters") else 1
    bs=e.get("base_stats",{}); cur_hp=bs.get("hp",0) or 1
    tgt_hp=nice(800*(1.6**(chap-1))); f=tgt_hp/cur_hp
    for k in list(bs.keys()):
        if isinstance(bs[k],(int,float)): bs[k]=nice(bs[k]*f)
    bs["hp"]=tgt_hp
new_prs=[s["power_req"] for ch in cam["chapters"] for s in ch["stages"]]
new_nonmono=sum(1 for i in range(1,len(new_prs)) if new_prs[i]<new_prs[i-1])
S("campaign.json",cam)
report.append(f"\n→ power_req TRƯỚC: range {min(old_prs):,}–{max(old_prs):,}, **{old_nonmono} bước giảm ngược** (vỡ). "
              f"SAU: range {min(new_prs):,}–{max(new_prs):,}, **{new_nonmono} bước giảm ngược** (đơn điệu tăng toàn bộ 100 stage). "
              "Boss/enemy combat stat cũng scale lại theo curve sạch (boss HP 5000·1.6^(c-1), enemy 800·1.6^(chap-1)), giữ nguyên tỉ lệ stat gốc.\n")

# ---------- 3) ARTIFACTS max_level ladder ----------
report.append("## 3. Artifact — ladder max_level\n")
art=L("artifacts.json")
LADDER={"common":10,"rare":12,"epic":15,"legendary":18,"mythic":20}
cnt=0
for a in art["artifacts"]:
    nl=LADDER.get(a["rarity"],a.get("max_level"))
    if a.get("max_level")!=nl: a["max_level"]=nl; cnt+=1
S("artifacts.json",art)
report.append("max_level theo rarity: " + ", ".join(f"{r} {v}" for r,v in LADDER.items()) +
              f" → **{cnt}** artifact cập nhật (legendary/mythic giờ tách bậc rõ ràng).\n")

open(os.path.join(DOCS,"20-balance-report.md"),"w",encoding="utf-8").write("\n".join(report))
print("Balance pass done. Report -> docs/20-balance-report.md")
print(f"  bodyparts changed={changed} capped={capped}")
print(f"  campaign nonmono {old_nonmono}->{new_nonmono}; power range {min(new_prs):,}..{max(new_prs):,}")
print(f"  bossPR: "+", ".join(f"c{c}={v:,}" for c,v in bossPR.items()))
print(f"  artifacts max_level updated={cnt}")
