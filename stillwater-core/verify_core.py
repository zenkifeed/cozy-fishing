"""Bản port Python 1-1 của Core C# — chỉ để KIỂM CHỨNG logic, không phải code game."""
import json, math, random

cfg = json.load(open('stillwater/Assets/StreamingAssets/fishing_config.json'))
C = cfg['fishing_core']
FISH = cfg['fish']
SKILLS = {s['id']: s for s in cfg['sim_skill_profiles']}

def clamp(v, lo, hi): return lo if v < lo else (hi if v > hi else v)

def wait_time(d):
    denom = (1 + d['LurePower']*C['K_LURE']) * (1 + d['SpeedPct']/100)
    return clamp(C['T_BASE']/denom, C['T_WAIT_MIN'], C['T_WAIT_MAX'])

def cr_deck(d): return min(C['CR_BASE'] + d['CatchRate'], C['CR_CAP_DECK'])
def cr_total(d, cons=0): return min(cr_deck(d) + cons, C['CR_CAP_TOTAL'])

def strike_window(cr, mult, miss):
    raw = C['W_MIN'] + (C['W_MAX']-C['W_MIN'])*(cr/C['CR_CAP_DECK'])
    return clamp(raw*mult*(C['RETRY_SHRINK']**miss), C['W_HARD_MIN'], C['W_HARD_MAX'])

def roll_fish(d, rng):
    ws = [f['base_weight']*(1+d['Luck']*f['luck_weight_per_point']) for f in FISH]
    r = rng.random()*sum(ws)
    for f, w in zip(FISH, ws):
        r -= w
        if r <= 0: return f
    return FISH[-1]

def run_cast(d, skill, rng, tournament=False):
    """Trả về (landed, elapsed, coin). Mô phỏng đúng luồng của FishingSession."""
    maxatt = C['MAX_ATTEMPTS_TOURNAMENT'] if tournament else C['MAX_ATTEMPTS_FREE']
    t = C['CAST_DURATION']
    t += wait_time(d)*rng.uniform(C['WAIT_JITTER_MIN'], C['WAIT_JITTER_MAX'])
    t += C['TELL_DURATION']
    f = roll_fish(d, rng)
    cr = cr_total(d)
    miss = 0
    while miss < maxatt:
        W = strike_window(cr, f['window_mult'], miss)
        reaction = max(C['R_FLOOR'], rng.gauss(skill['mu_r'], skill['sigma_r']))
        if reaction <= W:
            t += reaction
            break
        t += W; miss += 1
    else:
        return False, t, 0.0                      # hết lượt giật
    if f['weight_class'] <= 1:
        return True, t, f['price']
    if d['LineStrength'] < f['line_req']:
        return False, t, 0.0                      # gate cứng
    # LANDING: giữ tới tension 80 rồi nhả
    prog = tens = 0.0; thrash = 0; dt = 0.05; guard = 0
    reel = C['REEL_BASE']*(1+d['SpeedPct']/100)
    trate = max(0, f['pull_power'] - d['LineStrength']*C['K_LINE'])
    while prog < 100 and guard < 20000:
        guard += 1; t += dt
        if tens < 80:
            prog += reel*dt; tens += trate*dt
        else:
            tens = max(0, tens - C['TENSION_RECOVER']*dt)
        if tens >= 100:
            prog = max(0, prog - C['THRASH_PROGRESS_LOSS']); tens = 50; thrash += 1
            if thrash >= C['MAX_THRASH']: return False, t, 0.0
    return True, t, f['price']

def sim(d, skill_id, n=40000, seed=1):
    rng = random.Random(seed); sk = SKILLS[skill_id]
    landed = coin = time = 0
    for _ in range(n):
        ok, t, c = run_cast(d, sk, rng)
        time += t; coin += c; landed += ok
    return landed/n*100, coin/time*60, time/n

DECKS = [
    ('khởi đầu', dict(CatchRate=10, Luck=2,  LurePower=2,  LineStrength=5,  SpeedPct=5)),
    ('giữa game', dict(CatchRate=23, Luck=7,  LurePower=7,  LineStrength=12, SpeedPct=12)),
    ('cận max',  dict(CatchRate=33, Luck=9,  LurePower=10, LineStrength=18, SpeedPct=20)),
    ('max',      dict(CatchRate=48, Luck=15, LurePower=14, LineStrength=26, SpeedPct=30)),
]

print('=== BẢNG CỬA SỔ GIẬT (đối chiếu spec §3.2) ===')
print('deck'.ljust(11), 'CR'.rjust(4), ''.join(f['id'].rjust(11) for f in FISH))
for name, d in DECKS:
    cr = cr_total(d)
    print(name.ljust(11), str(cr).rjust(4),
          ''.join(f"{strike_window(cr,f['window_mult'],0):.2f}s".rjust(11) for f in FISH))

print('\n=== MA TRẬN DECK × KỸ NĂNG (coin/phút) ===')
print('kỹ năng'.ljust(11), ''.join(n.rjust(11) for n,_ in DECKS))
res = {}
for sk in ['clumsy','average','skilled']:
    row = [sim(d, sk)[1] for _, d in DECKS]
    res[sk] = row
    print(sk.ljust(11), ''.join(f'{v:.0f}'.rjust(11) for v in row))
print(f"\nBiên độ DECK   (khởi đầu→max, average): x{res['average'][3]/res['average'][0]:.1f}")
print(f"Biên độ KỸ NĂNG (clumsy→skilled, giữa game): x{res['skilled'][1]/res['clumsy'][1]:.1f}")

print('\n=== SÀN CHO NGƯỜI CHƠI LƠ ĐÃNG (deck khởi đầu) ===')
p, cpm, spc = sim(DECKS[0][1], 'distracted')
print(f'bắt được {p:.0f}% tổng số lượt · {spc:.1f}s mỗi lượt · {cpm:.0f} coin/phút')
