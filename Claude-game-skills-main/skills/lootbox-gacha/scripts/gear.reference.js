// gear.js — TẦNG SỨC MẠNH (power systems) cho prototype: equipment/sets, trophy, training,
// hard cap, lootbox, nâng raw hero 3 chỉ số ATK/HP/DEF. THUẦN dữ liệu + toán (KHÔNG đụng DOM/three)
// → engine.js import được, node tools chạy headless sạch.
// Số liệu bám /data/{sets,trophies,power_systems,prestige,progression,economy,dungeons}.json.
import { RARITY, hashStr, seededRand } from './data.js';

// ----- STAT DEFS (Ch.19) — id khớp statHint sets.json + capStat trophies.json -----
// kind: 'combat' đưa vào derived ảnh hưởng trận; 'eco' chỉ kinh tế/điểm sức mạnh.
export const STATS = {
  atk:           { name:'Sát Thương', icon:'💥', kind:'combat' },
  hp:            { name:'Máu',         icon:'❤️', kind:'combat' },
  def:           { name:'Phòng Thủ',   icon:'🛡️', kind:'combat' },
  income:        { name:'Thu Nhập',    icon:'🪙', kind:'eco' },
  reflex:        { name:'Phản Xạ',     icon:'⚡', kind:'combat' },
  stamina:       { name:'Thể Lực',     icon:'💨', kind:'combat' },
  crit_rate:     { name:'Tỉ Lệ Crit',  icon:'🎯', kind:'combat' },
  crit_dmg:      { name:'Sát Crit',    icon:'🔪', kind:'combat' },
  double_hit:    { name:'Đòn Đôi',     icon:'✌️', kind:'combat', cap:0.30 },
  triple_hit:    { name:'Đòn Ba',      icon:'🤟', kind:'combat', cap:0.10 },
  dmg_reduction: { name:'Giảm Dmg',    icon:'🛡️', kind:'combat' },
  lifesteal:     { name:'Hút Máu',     icon:'🩸', kind:'combat' },
  rage_gain:     { name:'Nộ',          icon:'🔥', kind:'combat' },
  shield:        { name:'Khiên',       icon:'🔰', kind:'combat' },
  execute:       { name:'Kết Liễu',    icon:'☠️', kind:'combat' },
  bleed:         { name:'Chảy Máu',    icon:'🩸', kind:'combat' },
  burn:          { name:'Thiêu',       icon:'🔥', kind:'combat' },
  freeze:        { name:'Đóng Băng',   icon:'❄️', kind:'combat' },
  shock:         { name:'Sét',         icon:'⚡', kind:'combat' },
  pierce:        { name:'Xuyên',       icon:'🗡️', kind:'combat' },
  regen:         { name:'Hồi Phục',    icon:'💚', kind:'combat' },
  combo:         { name:'Liên Hoàn',   icon:'🎵', kind:'combat' },
  summon:        { name:'Triệu Hồi',   icon:'🐱', kind:'combat' },
};

export const SLOTS = [
  { id:'glove',     name:'Găng',     icon:'🥊' },
  { id:'ring',      name:'Nhẫn',     icon:'💍' },
  { id:'bracelet',  name:'Vòng Tay', icon:'📿' },
  { id:'wristband', name:'Băng Tay', icon:'🎽' },
  { id:'charm',     name:'Bùa',      icon:'🧿' },
  { id:'oil',       name:'Dầu',      icon:'🫗' },
];
export const SLOT_IDS = SLOTS.map(s => s.id);

// ----- 20 SETS (sets.json) — statHint mỗi item + bonus 2/4/6 (prose VI từ GDD) -----
export const SETS = [
  { id:'set_dau_si', name:'Đấu Sĩ', rarity:'rare', playstyle:'Aggro / ATK',
    items:[['glove','Đấm Sắt','atk'],['ring','Thôi Sơn','crit_dmg'],['bracelet','Gân Guốc','hp'],['wristband','Chiến','reflex'],['charm','Hổ Báo','rage_gain'],['oil','Nóng','atk']],
    bonuses:{2:'+ATK',4:'Đánh trúng → +rage',6:'Perfect → cú kế +50% dmg'} },
  { id:'set_li_don', name:'Lì Đòn', rarity:'rare', playstyle:'Defense / HP',
    items:[['glove','Bọc Mút','hp'],['ring','Đá Tảng','hp'],['bracelet','Giáp','dmg_reduction'],['wristband','Dày','reflex'],['charm','Bất Hoại','dmg_reduction'],['oil','Cao Trâu','hp']],
    bonuses:{2:'+HP',4:'Né hụt giảm 40% dmg',6:'HP<50% → +15% giảm dmg'} },
  { id:'set_phan_xa', name:'Phản Xạ', rarity:'epic', playstyle:'Dodge / Counter',
    items:[['glove','Lông Vũ','reflex'],['ring','Chớp','reflex'],['bracelet','Nhanh','stamina'],['wristband','Thần Tốc','reflex'],['charm','Linh Miêu','reflex'],['oil','Trơn','reflex']],
    bonuses:{2:'+Reflex',4:'Né đẹp → phản đòn nhẹ',6:'3 né liên tiếp → hồi đầy stamina + shield'} },
  { id:'set_hut_mau', name:'Hút Máu', rarity:'epic', playstyle:'Sustain / Lifesteal',
    items:[['glove','Răng Nanh','lifesteal'],['ring','Huyết','lifesteal'],['bracelet','Dơi','hp'],['wristband','Đỏ','atk'],['charm','Ma Cà Rồng','lifesteal'],['oil','Tiết','lifesteal']],
    bonuses:{2:'+Lifesteal',4:'Perfect → hồi nhiều máu',6:'Thắng lượt → hồi 8% HP'} },
  { id:'set_sat_thu', name:'Sát Thủ', rarity:'epic', playstyle:'Crit',
    items:[['glove','Dao Găm','crit_rate'],['ring','Tử Thần','crit_dmg'],['bracelet','Bóng Đêm','atk'],['wristband','Im Lặng','reflex'],['charm','Đầu Lâu','crit_dmg'],['oil','Độc','crit_rate']],
    bonuses:{2:'+Crit Rate',4:'Perfect bỏ qua 30% defense',6:'Crit → +crit dmg cộng dồn cả trận'} },
  { id:'set_cuong_no', name:'Cuồng Nộ', rarity:'epic', playstyle:'Rage / Special',
    items:[['glove','Cuồng','atk'],['ring','Lửa','rage_gain'],['bracelet','Giận','hp'],['wristband','Bốc Hỏa','rage_gain'],['charm','Quỷ Dữ','rage_gain'],['oil','Cay','rage_gain']],
    bonuses:{2:'+20% rage gain',4:'Special rẻ hơn 1 hit',6:'Dùng special → +shield + 1 lượt buff dmg'} },
  { id:'set_song_thu', name:'Song Thủ', rarity:'legendary', playstyle:'Double / Triple Hit',
    items:[['glove','Sinh Đôi','double_hit'],['ring','Cặp','crit_rate'],['bracelet','Đối Xứng','atk'],['wristband','Kép','reflex'],['charm','Âm Dương','double_hit'],['oil','Nhân Đôi','double_hit']],
    bonuses:{2:'+Double Hit',4:'Double hit cú 2 +crit',6:'10% Triple Hit'} },
  { id:'set_khien_than', name:'Khiên Thần', rarity:'rare', playstyle:'Shield',
    items:[['glove','Khiên','hp'],['ring','Hộ Mệnh','shield'],['bracelet','Thành','dmg_reduction'],['wristband','Chắn','reflex'],['charm','Thiên Thần','shield'],['oil','Bảo Hộ','shield']],
    bonuses:{2:'+Shield',4:'Mỗi 3 lượt → 1 shield chặn trọn đòn',6:'Shield vỡ → phản đòn'} },
  { id:'set_doc_xa', name:'Độc Xà', rarity:'epic', playstyle:'Poison / DoT',
    items:[['glove','Nọc','bleed'],['ring','Rắn','atk'],['bracelet','Độc','bleed'],['wristband','Xanh','reflex'],['charm','Hổ Mang','bleed'],['oil','Nọc Độc','bleed']],
    bonuses:{2:'+Bleed',4:'Đòn gây độc cộng dồn',6:'Địch >3 stack độc → +dmg lớn'} },
  { id:'set_may_man', name:'May Mắn', rarity:'legendary', playstyle:'Luck / Random',
    items:[['glove','Bốn Lá','crit_rate'],['ring','Cầu Vồng','crit_rate'],['bracelet','Xúc Xắc','hp'],['wristband','May','reflex'],['charm','Thần Tài','income'],['oil','Hên','crit_rate']],
    bonuses:{2:'+random stat',4:'% proc ngẫu nhiên mạnh',6:'Sắp KO → 25% hồi 30% HP (1 lần/trận)'} },
  { id:'set_toc_chien', name:'Tốc Chiến', rarity:'rare', playstyle:'Speed / First-strike',
    items:[['glove','Chớp Nhoáng','reflex'],['ring','Gió','reflex'],['bracelet','Nhẹ','stamina'],['wristband','Tốc','reflex'],['charm','Thỏ Rừng','reflex'],['oil','Tăng Tốc','reflex']],
    bonuses:{2:'+Reflex',4:'Đòn đầu mỗi trận +50% dmg',6:'3 lượt đầu đánh nhanh hơn'} },
  { id:'set_bang_gia', name:'Băng Giá', rarity:'epic', playstyle:'Slow / Freeze',
    items:[['glove','Băng','atk'],['ring','Tuyết','crit_rate'],['bracelet','Đá Lạnh','hp'],['wristband','Buốt','reflex'],['charm','Bông Tuyết','freeze'],['oil','Đông Cứng','freeze']],
    bonuses:{2:'Đòn trúng → giảm reflex địch',4:'20% đóng băng địch 1 lượt',6:'Địch bị slow → +dmg lên chúng'} },
  { id:'set_hoa_diem', name:'Hỏa Diệm', rarity:'epic', playstyle:'Burn',
    items:[['glove','Lửa','atk'],['ring','Than','crit_dmg'],['bracelet','Nham Thạch','hp'],['wristband','Cháy','atk'],['charm','Phượng Hoàng','burn'],['oil','Xăng','burn']],
    bonuses:{2:'Đòn gây burn',4:'Burn cộng dồn mạnh hơn',6:'Địch đang cháy → đòn +crit'} },
  { id:'set_loi_dinh', name:'Lôi Đình', rarity:'legendary', playstyle:'Chain / Shock',
    items:[['glove','Sấm','atk'],['ring','Tia Chớp','crit_rate'],['bracelet','Điện','reflex'],['wristband','Lôi','atk'],['charm','Bão Tố','shock'],['oil','Tĩnh Điện','shock']],
    bonuses:{2:'+Crit Rate',4:'Perfect → choáng nhẹ địch',6:'25% "sét đánh" +dmg lớn + bỏ qua defense'} },
  { id:'set_thien_dinh', name:'Thiền Định', rarity:'rare', playstyle:'Stamina / Regen',
    items:[['glove','Trúc','stamina'],['ring','Ngọc','reflex'],['bracelet','Sen','hp'],['wristband','An','stamina'],['charm','Niết Bàn','regen'],['oil','Thảo Mộc','stamina']],
    bonuses:{2:'+Stamina',4:'Không bị đánh 1 lượt → hồi stamina + HP',6:'Stamina đầy → +reflex'} },
  { id:'set_phuc_han', name:'Phục Hận', rarity:'epic', playstyle:'Comeback',
    items:[['glove','Sẹo','atk'],['ring','Báo Thù','crit_dmg'],['bracelet','Kiên Cường','hp'],['wristband','Hận','atk'],['charm','Bất Khuất','atk'],['oil','Sôi Máu','atk']],
    bonuses:{2:'HP<50% → +ATK',4:'Bị crit → +rage lớn',6:'HP<30% → +crit rate & lifesteal'} },
  { id:'set_bao_chua', name:'Bạo Chúa', rarity:'legendary', playstyle:'Execute / Snowball',
    items:[['glove','Vương Quyền','atk'],['ring','Bạo Ngược','crit_dmg'],['bracelet','Thống Trị','atk'],['wristband','Áp Chế','crit_rate'],['charm','Đầu Lâu Vàng','execute'],['oil','Quyền Lực','atk']],
    bonuses:{2:'Địch <25% HP → +dmg',4:'Thắng lượt → +1 stack uy quyền',6:'Hạ địch → hồi đầy rage'} },
  { id:'set_ho_ve', name:'Hộ Vệ', rarity:'rare', playstyle:'Defensive Bruiser',
    items:[['glove','Thành Trì','hp'],['ring','Kiên Cố','dmg_reduction'],['bracelet','Bảo Vệ','hp'],['wristband','Vững','reflex'],['charm','Hộ Thân','shield'],['oil','Bền Bỉ','hp']],
    bonuses:{2:'+HP',4:'Bắt đầu trận với 1 shield',6:'HP<50% → +20% giảm dmg & shield định kỳ'} },
  { id:'set_hu_khong', name:'Hư Không', rarity:'legendary', playstyle:'Pierce / Ignore Defense',
    items:[['glove','Hư Vô','atk'],['ring','Bóng Tối','crit_rate'],['bracelet','Nuốt Chửng','atk'],['wristband','Vô Hình','reflex'],['charm','Hố Đen','pierce'],['oil','Tịch Diệt','pierce']],
    bonuses:{2:'Đòn bỏ qua 15% defense',4:'Bỏ qua shield địch',6:'Perfect → bỏ qua toàn bộ defense + giảm hồi máu địch'} },
  { id:'set_hoang_kim', name:'Hoàng Kim', rarity:'epic', playstyle:'Income / Gold',
    items:[['glove','Vàng','income'],['ring','Kim Cương','crit_rate'],['bracelet','Bạc','hp'],['wristband','Mạ Vàng','reflex'],['charm','Thần Tài','income'],['oil','Dầu Mỏ','income']],
    bonuses:{2:'+Income',4:'Thắng lượt → +gold',6:'Thắng trận → bonus gold lớn'} },
];
export const SET_BY_ID = Object.fromEntries(SETS.map(s => [s.id, s]));
// item def tra cứu: setId+slot → {name, statHint}
export function itemDef(setId, slot) {
  const set = SET_BY_ID[setId]; if (!set) return null;
  const it = set.items.find(i => i[0] === slot); if (!it) return null;
  return { setId, slot, name: it[1], statHint: it[2] };
}

// ----- ĐỘ LỚN STAT MỖI ITEM theo rarity (giữ NHẸ để không phá balance; hard cap chặn trần) -----
// rarity multiplier áp lên base mỗi stat; tổng 6 slot legendary cùng set vẫn dưới trần hard cap.
const GEAR_RAR_MULT = { common:1.0, magic:1.4, rare:1.9, epic:2.6, legendary:3.5 };
const STAT_BASE = {   // giá trị mỗi item ở rarity common
  atk:0.015, hp:4, income:0.03, reflex:8, stamina:0.34, crit_rate:0.012, crit_dmg:0.045,
  double_hit:0.02, triple_hit:0.008, dmg_reduction:0.012, lifesteal:0.012, rage_gain:0.04,
  shield:0.03, execute:0.03, bleed:0.02, burn:0.02, freeze:0.02, shock:0.02, pierce:0.02,
  regen:0.02, combo:0.02, summon:0.02,
};
export function statRoll(statHint, rarity, rng = Math.random) {
  const base = STAT_BASE[statHint] || 0.02;
  const mult = GEAR_RAR_MULT[rarity] || 1;
  const variance = 0.85 + rng() * 0.30;   // ±15% dopamine
  const v = base * mult * variance;
  return statHint === 'hp' ? Math.round(v) : Math.round(v * 1000) / 1000;
}

// "điểm sức mạnh" 1 item (cho power score + so sánh nâng cấp)
export function itemPower(item) {
  const w = item.statHint === 'hp' ? 1 : (item.statHint === 'reflex' ? 0.6 : 320);
  return Math.round((item.val * w) + GEAR_RAR_MULT[item.rarity] * 12);
}

// ----- TẠO 1 EQUIPMENT từ rarity (rơi từ hộp) -----
let _uidc = 1;
export function rollItem(rarity, rng = Math.random, uid) {
  const set = SETS[Math.floor(rng() * SETS.length)];
  const slot = SLOT_IDS[Math.floor(rng() * SLOT_IDS.length)];
  const def = itemDef(set.id, slot);
  return {
    uid: uid || ('it' + (_uidc++) + '_' + Math.floor(rng() * 1e6)),
    setId: set.id, slot, name: def.name, statHint: def.statHint, rarity, val: statRoll(def.statHint, rarity, rng),
  };
}

// ===== HỢP NHẤT / GRADE-UP (Capybara Go style) — nâng rarity item bằng cách ghép đồ =====
// 2 tầng (giống Capybara Go: rarity thấp cần "duplicate"; epic+ cần "+N" rồi duplicate ở mức max):
//   • TẦNG THẤP (common→magic→rare→epic): ghép 3 món CÙNG rarity (bất kể set/slot) → 1 món rarity KẾ
//     (slot/set theo món nền đã chọn), +0, roll lại stat ở rarity mới.
//   • TẦNG CAO (epic trở lên): chỉ tiến được khi có 1 món "GIỐNG HỆT" (same set+slot+rarity+plus):
//       2× epic+0 → epic+1 · 2× epic+1 → epic+2 · 2× epic+2 → legendary+0 (ASCENSION).
//     legendary là rarity đỉnh → legendary+0/+1/+2 (chỉ tăng stat), +2 là trần (không còn rarity trên).
export const RARITY_ORDER = ['common', 'magic', 'rare', 'epic', 'legendary'];
export const GRADE_FROM = 'epic';   // rarity bắt đầu chuyển từ "ghép-3" sang "+plus duplicate"
export const MAX_PLUS = 2;          // epic+2 là mốc ascension; cũng là trần của legendary
export const PLUS_STEP = 0.25;      // +25% giá trị stat mỗi cấp "+"
export const LOW_MERGE_N = 3;       // 3 món rarity thấp → 1 món rarity kế
export const PAIR_MERGE_N = 2;      // 2 món "+" giống hệt → tiến 1 bước

export function rarityIndex(r) { return RARITY_ORDER.indexOf(r); }
export function nextRarity(r) { const i = rarityIndex(r); return (i >= 0 && i < RARITY_ORDER.length - 1) ? RARITY_ORDER[i + 1] : null; }
export function itemPlus(it) { return (it && it.plus) || 0; }
// chế độ ghép của 1 rarity: 'low' (ghép 3) hay 'grade' (cặp "+"); null nếu không áp dụng
export function mergeMode(rarity) { return rarityIndex(rarity) < rarityIndex(GRADE_FROM) ? 'low' : 'grade'; }
// 2 món "giống hệt" để ghép cặp ở tầng cao: cùng set + slot + rarity + plus (khác uid)
export function sameStack(a, b) {
  return !!a && !!b && a.uid !== b.uid && a.setId === b.setId && a.slot === b.slot
    && a.rarity === b.rarity && itemPlus(a) === itemPlus(b);
}
// fuel hợp lệ cho ghép-3 tầng thấp: cùng rarity (bất kể set/slot), khác uid nền
export function lowFuel(base, x) { return !!x && x.uid !== base.uid && x.rarity === base.rarity && mergeMode(x.rarity) === 'low'; }

// "kế hoạch" ghép cho 1 món nền dựa trên kho `inv` (gồm cả nền — lọc theo uid). UI + engine dùng chung.
export function mergePlan(base, inv) {
  if (!base) return null;
  const mode = mergeMode(base.rarity);
  if (mode === 'low') {
    const fuel = inv.filter(x => lowFuel(base, x));
    return {
      mode, need: LOW_MERGE_N, have: fuel.length + 1, fuel,
      canMerge: fuel.length >= LOW_MERGE_N - 1,
      target: { rarity: nextRarity(base.rarity), slot: base.slot, setId: base.setId, plus: 0, ascend: true },
    };
  }
  // tầng cao: cần 1 món giống hệt
  const twins = inv.filter(x => sameStack(base, x));
  const p = itemPlus(base);
  const ascend = p >= MAX_PLUS;                       // ở +max → ghép = lên rarity; else = lên "+"
  const nr = nextRarity(base.rarity);
  const blockedTop = ascend && !nr;                   // legendary+2 → không còn rarity trên
  const target = ascend
    ? { rarity: nr, slot: base.slot, setId: base.setId, plus: 0, ascend: true }
    : { rarity: base.rarity, slot: base.slot, setId: base.setId, plus: p + 1, ascend: false };
  return {
    mode, need: PAIR_MERGE_N, have: twins.length + 1, twins,
    canMerge: !blockedTop && twins.length >= PAIR_MERGE_N - 1,
    blockedTop, target,
  };
}

// stat của món SAU khi ghép. enhance "+": giữ stat nền ×(1+PLUS_STEP). low-merge / ascension: roll lại
// ở rarity mới nhưng KHÔNG bao giờ thấp hơn nền (luôn "đáng" — tránh dopamine âm).
export function mergedVal(base, target, rng = Math.random) {
  const round = (v) => base.statHint === 'hp' ? Math.round(v) : Math.round(v * 1000) / 1000;
  if (target.mode === 'enhance' || (target.ascend === false)) return round(base.val * (1 + PLUS_STEP));
  const def = itemDef(target.setId, target.slot);
  const rolled = statRoll(def ? def.statHint : base.statHint, target.rarity, rng);
  return base.statHint === 'hp' ? Math.max(base.val + 1, Math.round(rolled)) : Math.max(base.val, round(rolled));
}

// ===== DERIVE: cộng dồn stat từ các item đã trang bị + đếm mảnh set =====
// equipped = { slot: item|null }. Trả { stats:{statId:tổng}, setCount:{setId:n}, power }.
export function deriveGear(equipped) {
  const stats = {}; const setCount = {}; let power = 0;
  for (const slot of SLOT_IDS) {
    const it = equipped && equipped[slot]; if (!it) continue;
    stats[it.statHint] = (stats[it.statHint] || 0) + it.val;
    setCount[it.setId] = (setCount[it.setId] || 0) + 1;
    power += itemPower(it);
  }
  return { stats, setCount, power };
}
// các ngưỡng set đang kích hoạt: trả mảng {setId, count, tiers:[2,4,6 đạt]}
export function activeSetBonuses(setCount) {
  const out = [];
  for (const [setId, n] of Object.entries(setCount || {})) {
    const tiers = [2, 4, 6].filter(t => n >= t);
    if (tiers.length) out.push({ setId, count: n, tiers, set: SET_BY_ID[setId] });
  }
  return out;
}

// ===== SO SÁNH & GỢI Ý TRANG BỊ (guide người chơi: món nào mạnh hơn, nên mặc món nào) =====
// "điểm bộ đồ" = điểm sức mạnh thuần (Σ itemPower) + GIÁ TRỊ BONUS SET quy đổi. Bonus set là sức mạnh
// THẬT (combat) nhưng KHÔNG nằm trong itemPower → cộng vào đây để so sánh/auto-equip ưu tiên cả synergy.
export const SET_TIER_VALUE = { 2: 18, 4: 55, 6: 130 };   // điểm quy đổi mỗi mốc set 2/4/6
export function setBonusScore(setCount) {
  let v = 0;
  for (const n of Object.values(setCount || {})) for (const t of [2, 4, 6]) if (n >= t) v += SET_TIER_VALUE[t];
  return v;
}
// điểm tổng của 1 bộ đồ (equipped map) — dùng cho so sánh nâng cấp & tìm bộ mạnh nhất
export function loadoutScore(equipped) {
  const d = deriveGear(equipped);
  return d.power + setBonusScore(d.setCount);
}

// đánh giá 1 món trong KHO so với món ĐANG MẶC cùng slot:
//   delta  = thay đổi ĐIỂM BỘ ĐỒ nếu mặc món này (gồm cả synergy set) → tín hiệu "mạnh hơn / nên mặc"
//   dPower = chênh điểm sức mạnh thuần (bỏ qua set) — phần hiển thị phụ
// equipped=true nếu chính món này đang mặc.
export function itemEval(item, equipped) {
  const cur = (equipped && equipped[item.slot]) || null;
  if (cur && cur.uid === item.uid) return { cur, equipped: true, delta: 0, dPower: 0 };
  const base = loadoutScore(equipped || {});
  const next = loadoutScore({ ...(equipped || {}), [item.slot]: item });
  return { cur, equipped: false, delta: Math.round(next - base), dPower: itemPower(item) - (cur ? itemPower(cur) : 0) };
}

// gom các món KHẢ DỤNG cho mỗi slot = kho (inv) + món đang mặc (để auto-equip cân nhắc giữ nguyên).
function _poolBySlot(inv, equipped) {
  const by = {}; for (const slot of SLOT_IDS) by[slot] = [];
  for (const it of inv || []) if (by[it.slot]) by[it.slot].push(it);
  for (const slot of SLOT_IDS) { const cur = equipped && equipped[slot]; if (cur) by[slot].push(cur); }
  return by;
}
const _strongest = (arr) => arr.reduce((a, b) => (itemPower(b) > itemPower(a) ? b : a));
// leo đồi: lần lượt thử đổi từng slot sang ứng viên cho điểm bộ đồ cao nhất, lặp tới khi ổn định.
function _climb(start, by) {
  const cur = { ...start };
  let improved = true, guard = 0;
  while (improved && guard++ < 40) {
    improved = false;
    for (const slot of SLOT_IDS) {
      const arr = by[slot]; if (!arr.length) continue;
      let bestItem = cur[slot], bestScore = loadoutScore(cur);
      for (const cand of arr) {
        if (cand === cur[slot]) continue;
        const sc = loadoutScore({ ...cur, [slot]: cand });
        if (sc > bestScore + 1e-9) { bestScore = sc; bestItem = cand; }
      }
      if (bestItem !== cur[slot]) { cur[slot] = bestItem; improved = true; }
    }
  }
  return cur;
}
// BỘ ĐỒ MẠNH NHẤT từ kho+đang mặc. Gieo nhiều mầm (power-greedy + ép từng set) rồi leo đồi,
// giữ bộ điểm cao nhất → bắt được cả ca "phải đổi nhiều slot cùng lúc để mở mốc set".
export function bestLoadout(inv, equipped) {
  const by = _poolBySlot(inv, equipped);
  const greedy = {};
  for (const slot of SLOT_IDS) greedy[slot] = by[slot].length ? _strongest(by[slot]) : null;
  const seeds = [greedy];
  for (const set of SETS) {
    const seed = {};
    for (const slot of SLOT_IDS) {
      const arr = by[slot]; if (!arr.length) { seed[slot] = null; continue; }
      const inSet = arr.filter(x => x.setId === set.id);
      seed[slot] = _strongest(inSet.length ? inSet : arr);
    }
    seeds.push(seed);
  }
  let best = null, bestScore = -Infinity;
  for (const seed of seeds) {
    const out = _climb(seed, by);
    const sc = loadoutScore(out);
    if (sc > bestScore) { bestScore = sc; best = out; }
  }
  return best || greedy;
}

// ----- LOOTBOX (economy.json) — 4 loại hộp, tỉ lệ rơi rarity, giá + thời gian -----
// Ngoài EQUIPMENT (rates), mỗi hộp còn rơi: coin (vàng, range), gem [tỉ lệ, min, max] (HIẾM — hộp
// càng xịn càng dễ ra) và statChance (xác suất rơi 1 "chỉ số vĩnh viễn" rollBoxStat, scale theo hộp).
export const BOX_TYPES = [
  { id:'silver',    name:'Hộp Bạc',       icon:'🎁', rarity:'common',    hours:0.5, cost:{ coin:300 },
    rates:[['common',0.80],['magic',0.16],['rare',0.04],['epic',0],['legendary',0]], shard:[1,3],
    coin:[80,200],   gem:[0.05, 2, 5],   statChance:0.35 },
  { id:'gold',      name:'Hộp Vàng',      icon:'🎁', rarity:'rare',      hours:1.5, cost:{ gem:60 },
    rates:[['common',0.45],['magic',0.30],['rare',0.20],['epic',0.05],['legendary',0]], shard:[3,8],
    coin:[150,350],  gem:[0.15, 4, 10],  statChance:0.55 },
  { id:'magical',   name:'Hộp Phép',      icon:'🔮', rarity:'epic',      hours:4,  cost:{ gem:120 },
    rates:[['common',0.20],['magic',0.30],['rare',0.34],['epic',0.15],['legendary',0.01]], shard:[6,14],
    coin:[300,600],  gem:[0.30, 8, 20],  statChance:0.80 },
  { id:'legendary', name:'Hộp Huyền Thoại',icon:'🌟', rarity:'legendary', hours:8,  cost:{ gem:300 },
    rates:[['common',0,],['magic',0.10],['rare',0.45],['epic',0.35],['legendary',0.10]], shard:[12,28],
    coin:[700,1400], gem:[0.60, 20, 50], statChance:1.0 },
];
// pool "chỉ số vĩnh viễn" rơi từ hộp — CHỈ các stat đã được HARD CAP ở Meta.derived (an toàn balance).
export const BOX_STAT_POOL = ['atk','hp','crit_rate','crit_dmg','double_hit','dmg_reduction','lifesteal','rage_gain','execute'];
// roll 1 chỉ số: ~½ giá trị 1 item cùng rarity hộp (cộng dồn vào statBank, vẫn bị TRẦN hard cap chặn).
export function rollBoxStat(box, rng = Math.random) {
  const statHint = BOX_STAT_POOL[Math.floor(rng() * BOX_STAT_POOL.length)];
  const raw = statRoll(statHint, box.rarity, rng) * 0.5;
  const val = statHint === 'hp' ? Math.max(1, Math.round(raw)) : Math.round(raw * 1000) / 1000;
  return { statHint, val };
}
export const BOX_BY_ID = Object.fromEntries(BOX_TYPES.map(b => [b.id, b]));
export const BOX_SLOTS = 5;
// quay rarity theo bảng tỉ lệ của hộp
export function rollBoxRarity(box, rng = Math.random) {
  let r = rng(), acc = 0;
  for (const [tier, rate] of box.rates) { acc += rate; if (r <= acc) return tier; }
  return 'common';
}
// mở 1 hộp → { items:[equipment...], shard, coin, gem, stat }
export function openBox(boxId, rng = Math.random) {
  const box = BOX_BY_ID[boxId]; if (!box) return null;
  const nItems = box.id === 'magical' ? 2 : box.id === 'legendary' ? 3 : 1;
  const items = [];
  for (let i = 0; i < nItems; i++) {
    let rar = rollBoxRarity(box, rng);
    if (box.id === 'legendary' && i === 0 && rar !== 'legendary' && rng() < 0.5) rar = 'epic'; // sàn hộp HT
    items.push(rollItem(rar, rng));
  }
  const shard = box.shard[0] + Math.floor(rng() * (box.shard[1] - box.shard[0] + 1));
  // VÀNG: range theo hộp (fallback công thức cũ nếu thiếu data)
  const cr = box.coin || (box.id === 'silver' ? [40, 100] : [0, 30]);
  const coin = cr[0] + Math.floor(rng() * (cr[1] - cr[0] + 1));
  // GEM (HIẾM): chỉ rơi theo tỉ lệ của hộp [chance, min, max]
  let gem = 0;
  if (box.gem && rng() < box.gem[0]) gem = box.gem[1] + Math.floor(rng() * (box.gem[2] - box.gem[1] + 1));
  // CHỈ SỐ vĩnh viễn: rơi theo statChance, độ lớn scale theo rarity hộp
  const stat = rng() < (box.statChance || 0) ? rollBoxStat(box, rng) : null;
  return { items, shard, coin, gem, stat, box };
}

// ----- CHU KỲ RƯƠNG (Clash Royale) — THẮNG trận → rương KẾ TIẾP trong chuỗi CỐ ĐỊNH (KHÔNG random).
// CR thật: chu kỳ 240 ô (180 Bạc / 52 Vàng / 4 Khổng Lồ / 4 Phép). Prototype nén còn 24 ô giữ ĐÚNG
// tinh thần: phần lớn Bạc, đều đặn Vàng, hiếm Phép/Huyền Thoại ở vị trí CỐ ĐỊNH → onboarding có nhịp.
// Slot đầy (5/5) → KHÔNG nhận & con trỏ chu kỳ KHÔNG tiến (đúng CR). Mirror data/economy.json>chestCycle.
const CYCLE_GOLD = [3, 7, 11, 15, 19, 21];   // Hộp Vàng ở các vị trí này (Vàng đầu tiên ở thắng #4)
const CYCLE_MAGICAL = [13];                   // Hộp Phép (thắng #14)
const CYCLE_LEGENDARY = [23];                 // Hộp Huyền Thoại (thắng #24, cuối chu kỳ)
export const BOX_CYCLE = Array.from({ length: 24 }, (_, i) =>
  CYCLE_LEGENDARY.includes(i) ? 'legendary' :
  CYCLE_MAGICAL.includes(i)  ? 'magical'   :
  CYCLE_GOLD.includes(i)     ? 'gold'      : 'silver');
export const CYCLE_LEN = BOX_CYCLE.length;
// rương tại 1 vị trí chu kỳ (an toàn với pos âm / vượt biên)
export function chestAtCycle(pos) { return BOX_CYCLE[((pos % CYCLE_LEN) + CYCLE_LEN) % CYCLE_LEN]; }

// ----- VƯƠNG MIỆN (Clash Royale Crown Chest) — thắng/thua → crown theo phong độ; đủ 10 → Rương
// Vương Miện MIỄN PHÍ (mở ngay, không chiếm slot), tối đa 1 lần/ngày (như CR ~24h cooldown).
export const CROWN_GOAL = 10;
export const CROWN_CHEST_BOX = 'gold';        // nội dung tương đương Hộp Vàng
// crown 1 trận: thua vẫn +1 (như hạ 1 trụ ở CR) để meter luôn nhích; thắng 1–3 theo HP còn & fatality.
export function crownsForResult(win, hpFrac = 0, fatality = false) {
  if (!win) return 1;
  return Math.min(3, 1 + (hpFrac >= 0.5 ? 1 : 0) + (fatality ? 1 : 0));
}

// ----- NÂNG RAW HERO (Tier 1 Early) — 3 CHỈ SỐ: ATK / HP / DEF, coin, reset khi prestige -----
// Đây là TẦNG NÂNG CẤP duy nhất ở early game (KHÔNG có nâng găng / tiến hoá sao).
// Mỗi chỉ số nâng riêng bằng coin. Trong trận: SÁT THƯƠNG = ATK (người đánh) − DEF (người thủ).
export const HERO_STAT_MAX = 30;              // cấp tối đa mỗi chỉ số
export const HERO_STATS = ['atk', 'hp', 'def'];
// per = giá trị PHẲNG cộng mỗi cấp; base = coin gốc đường cong (mũ ~1.16×/cấp)
export const STAT_UP = {
  atk: { id: 'atk', name: 'Sát Thương', icon: '💥', per: 1.0, base: 50, accent: 'var(--slap)' },
  hp:  { id: 'hp',  name: 'Máu',        icon: '❤️', per: 8,   base: 45, accent: 'var(--pow)'  },
  def: { id: 'def', name: 'Phòng Thủ',  icon: '🛡️', per: 0.7, base: 55, accent: 'var(--mint)' },
};
// coin để nâng 1 chỉ số từ cấp `level` → `level+1` (null nếu đã max)
export function statUpCost(stat, level) {
  if (level >= HERO_STAT_MAX) return null;
  const s = STAT_UP[stat] || STAT_UP.atk;
  return Math.round(s.base * Math.pow(1.16, level));
}
// giá trị PHẲNG hiện tại của 1 chỉ số ở `level` (ATK/DEF = điểm sát thương; HP = máu cộng thêm)
export function statUpValue(stat, level) {
  const s = STAT_UP[stat]; if (!s) return 0;
  return s.per * Math.max(0, level);
}

// ----- CƠ CHẾ "NÂNG ĐỀU" KIỂU CAPYBARA GO -----
// Mỗi mốc = STAT_GATE cấp. Trong 1 band (mốc hiện tại), tự do nâng tới đỉnh band;
// MUỐN vượt mốc tiếp theo thì CẢ 3 chỉ số phải đạt mốc → không thể lệch/nghiêng về 1 chỉ số.
export const STAT_GATE = 5;                    // bước mốc đồng đều (mỗi 5 cấp)
// trần cấp band hiện tại cho MỌI chỉ số = mốc đã đạt đồng đều (min) + 1 bước.
// vd: min=0 → trần 5 (tự do tới 5); min=5 → trần 10; ... clamp bởi HERO_STAT_MAX.
export function statBandCap(levels) {
  const a = levels.atk || 0, h = levels.hp || 0, d = levels.def || 0;
  const min = Math.min(a, h, d);
  return Math.min(HERO_STAT_MAX, Math.floor(min / STAT_GATE) * STAT_GATE + STAT_GATE);
}
// mốc đồng đều ĐÃ chốt (cả 3 đều ≥) — dùng cho hint & thanh tích luỹ
export function statMilestoneLevel(levels) {
  const min = Math.min(levels.atk || 0, levels.hp || 0, levels.def || 0);
  return Math.floor(min / STAT_GATE) * STAT_GATE;
}
// 1 chỉ số có nâng được không: chưa max tuyệt đối VÀ chưa chạm trần band hiện tại
export function statCanUp(stat, levels) {
  const lv = levels[stat] || 0;
  if (lv >= HERO_STAT_MAX) return false;
  return lv < statBandCap(levels);
}

// ----- THANH TÍCH LUỸ (ACCUMULATE) — thưởng theo TỔNG cấp 3 chỉ số -----
// Vì gate ép nâng đều, tổng cấp = mốc*15 ⟺ cả 3 chỉ số cùng đạt mốc*5 (band hoàn tất).
// Mỗi mốc nhận 1 lần (lưu theo hero, KHÔNG reset khi prestige). Phần thưởng tăng dần.
export const UPGRADE_MILESTONES = [
  { tier: 1, level: 5,  total: 15, reward: { coin: 400,  gem: 20  } },
  { tier: 2, level: 10, total: 30, reward: { coin: 800,  gem: 30,  shard: 5  } },
  { tier: 3, level: 15, total: 45, reward: { coin: 1400, gem: 45,  shard: 8  } },
  { tier: 4, level: 20, total: 60, reward: { coin: 2200, gem: 65,  shard: 12 } },
  { tier: 5, level: 25, total: 75, reward: { coin: 3200, gem: 90,  shard: 18 } },
  { tier: 6, level: 30, total: 90, reward: { coin: 5000, gem: 140, shard: 30 } },
];
export const UPGRADE_MILESTONE_MAX = UPGRADE_MILESTONES[UPGRADE_MILESTONES.length - 1].total;

export const HERO_UNLOCK_SHARD = 60;          // shard để mở khoá 1 hero mới

// ----- HARD CAP (progression.json) — Trophy mở trần % cho atk/hp -----
export const HARD_CAPS = [
  { trophy:1000,  bonus:0.05 }, { trophy:5000,  bonus:0.12 },
  { trophy:20000, bonus:0.25 }, { trophy:50000, bonus:0.40 },
];
export const BASE_HEADROOM = 0.15;            // trần nền khi chưa có trophy cap
export function hardCapBonus(trophy) {
  let b = 0; for (const c of HARD_CAPS) if (trophy >= c.trophy) b = c.bonus; return b;
}
export function hardCapCeiling(trophy) { return BASE_HEADROOM + hardCapBonus(trophy); }   // tổng trần % cho atk/hp

// ----- TRAINING (power_systems.json trainingNodes) — sweat, vĩnh viễn, có cap + requires -----
export const TRAINING = [
  { id:'atk_pct',       name:'Tập Đấm',           stat:'atk',           per:0.02,  tier:'basic',    icon:'💥' },
  { id:'hp_pct',        name:'Tập Chịu Đòn',      stat:'hp',            per:0.025, tier:'basic',    icon:'❤️' },
  { id:'income_pct',    name:'Tập Kiếm Tiền',     stat:'income',        per:0.03,  tier:'basic',    icon:'🪙' },
  { id:'crit_rate',     name:'Mắt Cú Đêm',        stat:'crit_rate',     per:0.015, tier:'advanced', icon:'🎯' },
  { id:'crit_dmg',      name:'Cú Đấm Phá Thiên',  stat:'crit_dmg',      per:0.05,  tier:'advanced', icon:'🔪', requires:'crit_rate' },
  { id:'double_hit',    name:'Tay Nhân Đôi',      stat:'double_hit',    per:0.02,  tier:'advanced', icon:'✌️', cap:0.30 },
  { id:'triple_hit',    name:'Tay Ba Cú',         stat:'triple_hit',    per:0.01,  tier:'advanced', icon:'🤟', cap:0.10, requires:'double_hit' },
  { id:'dmg_reduction', name:'Da Thép',           stat:'dmg_reduction', per:0.015, tier:'advanced', icon:'🛡️' },
  { id:'reflex',        name:'Phản Xạ Siêu Việt', stat:'reflex',        per:7,     tier:'advanced', icon:'⚡' },
  { id:'stamina',       name:'Bền Bỉ Bất Diệt',   stat:'stamina',       per:1,     tier:'advanced', icon:'💨', cap:3, requires:'reflex' },
  { id:'lifesteal',     name:'Hút Sinh Khí',      stat:'lifesteal',     per:0.015, tier:'advanced', icon:'🩸', requires:'dmg_reduction' },
  { id:'shield',        name:'Khiên Tinh Thần',   stat:'shield',        per:0.04,  tier:'advanced', icon:'🔰', requires:'lifesteal' },
  { id:'execute',       name:'Đòn Kết Liễu',      stat:'execute',       per:0.04,  tier:'advanced', icon:'☠️', requires:'shield' },
];
export const TRAIN_BY_ID = Object.fromEntries(TRAINING.map(t => [t.id, t]));
export function trainCost(level) { return Math.round(3 * Math.pow(1.45, level)); }   // sweat node L → L+1
// giá trị 1 node ở 1 level (tôn trọng cap)
export function trainValue(node, level) {
  let v = node.per * level;
  if (node.cap != null) v = Math.min(node.cap, v);
  return node.stat === 'reflex' ? Math.round(v) : v;
}

// ----- 30 TROPHY (trophies.json) — sưu tập, mỗi cúp +nhẹ capStat -----
export const TROPHIES = [
  ['trophy_ban_tay_vang','Bàn Tay Vàng','atk','common'],['trophy_mat_day_thep','Mặt Dày Thép','hp','common'],
  ['trophy_heo_dat','Heo Đất','income','common'],['trophy_ne_nhu_chach','Né Như Chạch','reflex','common'],
  ['trophy_trau_li','Trâu Lì','stamina','common'],['trophy_sat_thu_mau_lanh','Sát Thủ Máu Lạnh','crit_rate','rare'],
  ['trophy_mot_cu_mot','Một Cú Một','crit_dmg','rare'],['trophy_song_phi','Song Phi','double_hit','rare'],
  ['trophy_da_te_giac','Da Tê Giác','dmg_reduction','rare'],['trophy_khat_mau','Khát Máu','lifesteal','rare'],
  ['trophy_cuong_phong','Cuồng Phong','rage_gain','rare'],['trophy_la_chan_vang','Lá Chắn Vàng','shield','rare'],
  ['trophy_hoa_than','Hỏa Thần','burn','rare'],['trophy_bang_tam','Băng Tâm','freeze','rare'],
  ['trophy_lien_hoan','Liên Hoàn','combo','rare'],['trophy_hoi_sinh','Hồi Sinh','regen','rare'],
  ['trophy_phan_xa_than','Phản Xạ Thần','reflex','rare'],['trophy_tam_lien_hoan','Tam Liên Hoàn','triple_hit','epic'],
  ['trophy_tu_than','Tử Thần','execute','epic'],['trophy_vo_dich_tuan','Vô Địch Tuần','atk','epic'],
  ['trophy_bang_hoi','Bang Hội','shield','epic'],['trophy_loi_vuong','Lôi Vương','shock','epic'],
  ['trophy_xuyen_pha','Xuyên Phá','pierce','epic'],['trophy_trieu_hoi','Triệu Hồi','summon','epic'],
  ['trophy_huyen_thoai_mua','Huyền Thoại Mùa','atk','legendary'],['trophy_bat_bai','Bất Bại','dmg_reduction','legendary'],
  ['trophy_vua_va','Vua Vả','crit_dmg','legendary'],['trophy_than_va','Thần Vả','combo','legendary'],
  ['trophy_ba_vuong','Bá Vương','atk','legendary'],['trophy_vinh_hang','Vĩnh Hằng','combo','legendary'],
].map(([id, name, capStat, rarity]) => ({ id, name, capStat, rarity }));
export const TROPHY_BY_ID = Object.fromEntries(TROPHIES.map(t => [t.id, t]));
// trophy gacha: quay theo trọng số rarity (hiếm hơn = ít gặp hơn)
const TROPHY_WEIGHT = { common:40, rare:22, epic:9, legendary:3 };
export function rollTrophy(rng = Math.random) {
  const pool = []; for (const t of TROPHIES) for (let i = 0; i < TROPHY_WEIGHT[t.rarity]; i++) pool.push(t);
  return pool[Math.floor(rng() * pool.length)];
}
export const TROPHY_GACHA_COST = 10;   // sweat / roll
