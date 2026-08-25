// locker.js — TỦ ĐỒ: trang bị equipment 6 slot (T2), NÂNG CẤP 3 chỉ số raw ATK/HP/DEF (T1, coin),
// triệu hồi/mở khoá hero. KHÔNG có nâng găng / tiến hoá sao. Modal theo mẫu clan/survival.
import { Meta } from './engine.js';
import { HEROES, HERO_BY_ID, RARITY } from './data.js';
import { STATS, SLOTS, SET_BY_ID, activeSetBonuses, itemPower,
  HERO_STATS, STAT_UP, HERO_STAT_MAX, HERO_UNLOCK_SHARD,
  STAT_GATE, UPGRADE_MILESTONES, itemPlus, PLUS_STEP } from './gear.js';

const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
// emoji currency/stat → icon (qua UI.iconify nếu sẵn sàng; fail-safe giữ emoji)
const ICO = (str) => { const u = (typeof window !== 'undefined') && window.__SS && window.__SS.ui; return u && u.iconify ? u.iconify(str) : str; };
// art pack PNG (equipment set / slot) → <img>, fallback emoji slot
const ART = (id, fb, cls) => { const u = (typeof window !== 'undefined') && window.__SS && window.__SS.ui; return u && u.artImg ? u.artImg(id, fb, cls) : fb; };
export const RAR_HEX = { common:'#b9c4cc', magic:'#5b8cff', rare:'#ffcb1f', epic:'#c45bff', legendary:'#ff7a3b' };
export const RAR_NAME = { common:'Thường', magic:'Phép', rare:'Hiếm', epic:'Sử Thi', legendary:'H.Thoại' };
// thứ tự rarity (để vẽ "gem" độ hiếm: common 1 viên → legendary 5 viên)
export const RAR_ORDER = ['common', 'magic', 'rare', 'epic', 'legendary'];
// dải viên ngọc thể hiện độ hiếm — số viên = bậc rarity (clamp 1..5).
export function rarityGems(rarity) {
  const n = Math.max(1, RAR_ORDER.indexOf(rarity) + 1);
  return Array.from({ length: 5 }, (_, i) => `<i class="rg${i < n ? ' on' : ''}"></i>`).join('');
}
// chữ mô tả giá trị 1 stat của item
export function statText(hint, val) {
  const s = STATS[hint] || { name: hint };
  if (hint === 'hp') return `+${val} HP`;
  if (hint === 'reflex') return `+${Math.round(val)}ms né`;
  if (hint === 'stamina') return `+${(+val).toFixed(2)} thể lực`;
  return `+${(val * 100).toFixed(1)}% ${s.name}`;
}
const slotName = (id) => (SLOTS.find(s => s.id === id) || {}).name || id;
const slotIcon = (id) => (SLOTS.find(s => s.id === id) || {}).icon || '▫️';
const toast = (t) => window.__SS && window.__SS.ui && window.__SS.ui.toast(t);
// paper-doll: cột trái = tay/tấn công · cột phải = thân/phòng thủ (chỉ là vị trí, data-slot giữ đúng slot)
const DOLL_LEFT = ['glove', 'ring', 'oil'];
const DOLL_RIGHT = ['wristband', 'bracelet', 'charm'];

export const Locker = {
  modal: null, root: null, tab: 'gear', mergeSel: null,
  // tên hiển thị từng tab (subset tuỳ host)
  _tabName: { gear: 'Trang Bị', up: 'Nâng Cấp', sum: 'Đấu Thủ' },
  // markup chung cho card (modal & inline). tabs = subset; ẩn thanh tab khi chỉ 1 mục.
  _cardHTML(tabs, withClose, title) {
    const bar = tabs.length > 1
      ? `<div class="ss-tabs">${tabs.map(t => `<button class="ss-tab" data-t="${t}">${this._tabName[t]}</button>`).join('')}</div>`
      : '';
    return `
      <div class="ss-head-bar"><span class="ss-h-title">${title || '🎒 TỦ ĐỒ'}</span>${withClose ? '<button class="ss-x">✕</button>' : '<span class="ss-h-sub"></span>'}</div>
      <div class="ss-cur"></div>
      ${bar}
      <div class="ss-body"></div>`;
  },
  _wireTabs(card) {
    card.querySelectorAll('.ss-tab').forEach(b => b.onclick = () => {
      this.tab = b.dataset.t; this.mergeSel = null;
      const mp = card.querySelector('.merge-pick'); if (mp) mp.remove();
      this.render();
    });
  },
  init() {
    if (this.modal) return;
    const m = el('div', 'ss-modal locker-modal');
    m.innerHTML = `<div class="ss-card">${this._cardHTML(['gear', 'up', 'sum'], true, '🎒 TỦ ĐỒ')}</div>`;
    document.getElementById('app').appendChild(m);
    this.modal = m;
    m.querySelector('.ss-x').onclick = () => this.hide();
    m.addEventListener('click', (e) => { if (e.target === m) this.hide(); });
    this._wireTabs(m.querySelector('.ss-card'));
  },
  open(tab) { this.init(); if (tab) this.tab = tab; this.root = this.modal.querySelector('.ss-card'); this.modal.classList.add('show'); this.render(); },
  hide() { if (this.modal) { this.modal.querySelectorAll('.slot-pick,.merge-pick').forEach(p => p.remove()); this.modal.classList.remove('show'); } },
  // mount Locker THẲNG vào 1 màn hình nav. opts={tabs,tab,title}. Mỗi host nhớ subset riêng.
  mount(host, opts = {}) {
    const tabs = opts.tabs || ['gear', 'up', 'sum'];
    this.tab = opts.tab || tabs[0];
    if (host._lockerBuilt !== true) {
      host.classList.add('locker-inline');
      // bọc trong .ss-card → nền ĐẶC (solid) như popup, không còn nhìn xuyên ra scene 3D phía sau.
      host.innerHTML = `<div class="ss-card">${this._cardHTML(tabs, false, opts.title)}</div>`;
      host._lockerBuilt = true;
      this._wireTabs(host);
    }
    this.root = host.querySelector('.ss-card');
    host.querySelectorAll('.slot-pick,.merge-pick').forEach(p => p.remove());   // dọn picker/ghép sót khi quay lại tab
    this.render();
    return host;
  },

  render() {
    const s = Meta.s; const root = this.root || (this.modal && this.modal.querySelector('.ss-card'));
    if (!root) return;
    this.root = root;
    root.querySelector('.ss-cur').innerHTML = ICO(
      `<span class="pill">🪙 ${s.coin}</span><span class="pill">💎 ${s.gem}</span>
       <span class="pill">🧩 ${s.shard}</span><span class="pill">✨ ${s.dust}</span>`);
    root.querySelectorAll('.ss-tab').forEach(b => b.classList.toggle('on', b.dataset.t === this.tab));
    const body = root.querySelector('.ss-body');
    if (this.tab === 'gear') this._gear(body);
    else if (this.tab === 'up') this._up(body);
    else this._sum(body);
    const ui = window.__SS && window.__SS.ui;
    if (ui) { ui.renderTop(); if (ui._runUpgradeTut) ui._runUpgradeTut(); }   // gắn lại spotlight ATK sau mỗi lần re-render
  },

  // chỉ số TỔNG hiệu lực (gồm trang bị + training + cúp + nâng raw) → "ghi nhận" mọi nguồn cộng.
  // Mặc đồ vào là các chip này NHẢY ngay → người chơi thấy rõ chỉ số được cộng.
  _statSummary(d) {
    const c = d.combat || {};
    const pct = (v) => `+${(v * 100).toFixed(1)}%`;
    const rows = [];
    const atkPct = (c.atkMult || 1) - 1;                 // % sát thương từ gear/training/cúp
    if (atkPct > 0.0005 || (c.atkFlat || 0) > 0)
      rows.push(['atk', [atkPct > 0.0005 ? pct(atkPct) : '', (c.atkFlat || 0) > 0 ? `+${Math.round(c.atkFlat)}` : ''].filter(Boolean).join(' ')]);
    rows.push(['hp', `${d.maxHp}`]);                     // máu tối đa (đã gồm gear HP)
    if ((c.defFlat || 0) > 0) rows.push(['def', `+${Math.round(c.defFlat)}`]);
    const map = [['crit_rate', c.critRateAdd], ['crit_dmg', c.critDmgAdd], ['double_hit', c.doubleHit],
      ['triple_hit', c.tripleHit], ['dmg_reduction', c.dmgReduction], ['lifesteal', c.lifesteal],
      ['rage_gain', c.rageGain], ['execute', c.execute], ['pierce', c.pierceVal]];
    for (const [k, v] of map) if ((v || 0) > 0.0005) rows.push([k, pct(v)]);
    if ((d.dodgeBonusMs || 0) > 0) rows.push(['reflex', `+${Math.round(d.dodgeBonusMs)}ms`]);
    return rows.map(([k, txt]) => {
      const s = STATS[k] || { icon: '•', name: k };
      return `<span class="stat-chip"><b>${s.icon} ${s.name}</b> <span class="sv">${txt}</span></span>`;
    }).join('');
  },

  // ---------- TRANG BỊ (paper-doll: hero center, 3 slot dọc mỗi bên) ----------
  _gear(body) {
    const eq = Meta.s.equipped;
    const heroId = Meta.s.selectedHero; const hero = HERO_BY_ID[heroId]; const hr = RARITY[hero.rarity];
    const d = Meta.derived(heroId);
    const ui = window.__SS && window.__SS.ui;
    const bestUp = Meta.bestUpgrades();   // {slot:{uid,delta}} — món trong kho NÊN MẶC (mạnh hơn) cho slot đó
    // slot kiểu Capybara Go: khung vuông viền rarity ôm icon, badge +N góc, nhãn slot + tên + stat.
    // có món mạnh hơn trong kho → chấm ▲ nhắc "nên đổi"; ô trống → lời nhắc nhẹ.
    const slotCell = (slot) => {
      const it = eq[slot];
      const plus = it ? itemPlus(it) : 0;
      const up = bestUp[slot];
      return `<button class="eq-slot ${it ? '' : 'empty'} ${up ? 'has-up' : ''}" data-slot="${slot}" data-rar="${it ? it.rarity : ''}" style="--rar:${it ? RAR_HEX[it.rarity] : '#3a1420'}">
        <span class="es-slot">${slotName(slot)}</span>
        <span class="es-frame">
          ${plus ? `<span class="es-plus">+${plus}</span>` : ''}
          ${up ? `<span class="es-up" title="Có món mạnh hơn trong kho">▲</span>` : ''}
          <span class="es-ic">${it ? ART('set.' + it.setId, slotIcon(slot), 'es-art') : ART('slot.' + slot, slotIcon(slot), 'es-art')}</span>
        </span>
        <span class="es-name">${it ? it.name : '—'}</span>
        <span class="es-stat">${it ? statText(it.statHint, it.val) : 'Trống'}</span>
      </button>`;
    };
    const leftCol = DOLL_LEFT.map(slotCell).join('');
    const rightCol = DOLL_RIGHT.map(slotCell).join('');
    const avatar = ui ? ui.heroAvatar(hero) : hero.emoji;
    const isImg = String(avatar).indexOf('av-img') !== -1;   // fallback emoji → phóng to (không phụ thuộc :has)
    // sân khấu hero: plate SỨC MẠNH nổi trên đỉnh + paper-doll (3 slot mỗi bên) ôm chân dung lớn.
    const stage = `<div class="eq-stage">
      <div class="eq-power"><span class="eqp-lbl">⚡ SỨC MẠNH</span><span class="eqp-val">${d.power}</span></div>
      <div class="eq-doll">
        <div class="eq-col left">${leftCol}</div>
        <div class="eq-center">
          <div class="eq-hero-frame ${isImg ? '' : 'emoji'}" style="--rar:${hr.color}">${avatar}
            <div class="eh-name">${hero.emoji} ${hero.name}</div></div>
        </div>
        <div class="eq-col right">${rightCol}</div>
      </div>
    </div>`;
    // nút TỰ ĐỘNG MẶC bộ mạnh nhất — chỉ hiện khi có đồ trong kho. Nhấn mạnh khi đang có món nên đổi.
    const upN = Object.keys(bestUp).length;
    const autoBtn = Meta.s.inv.length
      ? `<button class="auto-eq ${upN ? 'glow' : ''}">⚡ TỰ ĐỘNG MẶC MẠNH NHẤT${upN ? `<span class="ae-n">${upN} ô nên đổi</span>` : ''}</button>`
      : '';
    const active = activeSetBonuses(d.gear.setCount);
    const setb = active.length ? active.map(a => {
      const set = SET_BY_ID[a.setId];
      return a.tiers.map(t => `<span class="setb-chip on">${set.name} (${t}): ${set.bonuses[t]}</span>`).join('');
    }).join('') : `<span class="ss-note">Mặc ≥2 món cùng set để mở bonus.</span>`;
    // ----- GHÉP ĐỒ (Capybara Go): nút ĐỘC LẬP mở trình ghép riêng (quick + manual). KHÔNG ghép inline. -----
    const mgN = Meta.mergeReadyCount();
    const forgeBtn = (Meta.s.inv.length || Object.values(Meta.s.equipped).some(Boolean))
      ? `<button class="forge-btn ${mgN ? 'glow' : ''}">⬆️ GHÉP ĐỒ${mgN ? `<span class="fg-n">${mgN} món ghép được</span>` : '<span class="fg-n">gộp đồ lên rarity cao</span>'}</button>`
      : '';
    // sắp xếp: món MỚI lên đầu (để thấy ngay), rồi tới điểm sức mạnh giảm dần.
    const inv = Meta.s.inv.slice().sort((a, b) =>
      (Meta.isNewGear(b.uid) - Meta.isNewGear(a.uid)) || (itemPower(b) - itemPower(a)));
    const items = inv.length
      ? inv.map(it => this.itemCard(it, {
          isNew: Meta.isNewGear(it.uid), ev: Meta.equipEval(it.uid),
          recommend: bestUp[it.slot] && bestUp[it.slot].uid === it.uid,
        })).join('')
      : `<div class="ss-empty">Kho trống — mở hộp ở Cửa Hàng để săn đồ.</div>`;
    const toEq = Meta.matchesToUnlock('equipment');
    const banner = toEq > 0
      ? `<div class="unlock-note">🎒 Trang bị bắt đầu <b>kéo sức mạnh rõ rệt từ trận 16</b> (còn ${toEq} trận). Cứ săn đồ & mặc trước cho quen!</div>`
      : '';
    body.innerHTML = ICO(`
      ${banner}
      ${stage}
      ${autoBtn}
      ${forgeBtn}
      <div class="eq-panel">
        <div class="ss-sec-h">📊 Chỉ Số <small class="ss-h-hint">gồm trang bị</small></div>
        <div class="stat-sum">${this._statSummary(d)}</div>
      </div>
      <div class="eq-panel">
        <div class="ss-sec-h">🎯 Bonus Set</div>
        <div class="setb">${setb}</div>
      </div>
      <div class="ss-sec-h">🎒 Kho (${inv.length}) <small class="ss-h-hint">· chạm ⬆️ GHÉP ĐỒ để gộp</small></div>
      <div class="item-grid">${items}</div>`);
    // đã XEM kho → tắt badge "MỚI" + chấm đỏ nav (NEW ribbon kỳ này đã render xong ở trên).
    Meta.markGearSeen();
    if (ui && ui.renderNav) ui.renderNav();
    // TỰ ĐỘNG MẶC bộ mạnh nhất (gồm cả synergy set) cho mọi slot
    const ab = body.querySelector('.auto-eq');
    if (ab) ab.onclick = () => {
      const r = Meta.autoEquip();
      if (r.changed) toast(`⚡ Tối ưu ${r.changed} ô${r.dPower > 0 ? ` · +${r.dPower} ⚡` : ''}`);
      else toast('✅ Đang mặc bộ mạnh nhất rồi!');
      this.render();
    };
    // chạm slot trên paper-doll → mở picker đổi/tháo món cho slot đó
    body.querySelectorAll('.eq-slot').forEach(n => n.onclick = () => this._slotPicker(n.dataset.slot));
    body.querySelectorAll('[data-eq]').forEach(n => n.onclick = () => {
      const it = Meta.s.inv.find(x => x.uid === n.dataset.eq); if (it) { Meta.equip(it); toast('🥊 Đã mặc ' + it.name); this.render(); }
    });
    body.querySelectorAll('[data-rc]').forEach(n => n.onclick = () => {
      const d = Meta.recycle(n.dataset.rc); if (d) { if (this.mergeSel === n.dataset.rc) this.mergeSel = null; toast(`✨ +${d} Bụi Phép`); this.render(); }
    });
    // GHÉP ĐỒ: mở trình ghép RIÊNG (quick merge + chọn nền thủ công). KHÔNG ghép inline trên thẻ.
    const fb = body.querySelector('.forge-btn');
    if (fb) fb.onclick = () => this._mergeOverlay();
  },

  // chữ mô tả ngắn cho thanh xem trước ghép (yêu cầu + kết quả + đủ điều kiện chưa)
  _mergeText(base, plan) {
    const t = plan.target;
    const rarLabel = (r, p) => `${RAR_NAME[r] || r}${p ? ` +${p}` : ''}`;
    if (plan.mode === 'low')
      return { req: `${plan.need} món ${RAR_NAME[base.rarity]} (bất kể set/slot)`, result: `${RAR_NAME[t.rarity]} ${slotName(t.slot)}`, ok: plan.canMerge };
    if (plan.blockedTop)
      return { req: `${rarLabel(base.rarity, itemPlus(base))} đã là cấp cao nhất`, result: '', ok: false };
    if (t.ascend)
      return { req: `2× ${rarLabel(base.rarity, itemPlus(base))} GIỐNG HỆT`, result: `⬆️ ${RAR_NAME[t.rarity]} ${slotName(t.slot)}`, ok: plan.canMerge };
    return { req: `2× ${rarLabel(base.rarity, itemPlus(base))} GIỐNG HỆT`, result: `${rarLabel(t.rarity, t.plus)} (+${Math.round(PLUS_STEP * 100)}%)`, ok: plan.canMerge };
  },

  // ---------- TRÌNH GHÉP ĐỒ RIÊNG (Capybara Go) — overlay trong .ss-card ----------
  // Nút độc lập "GHÉP ĐỒ" mở cái này. Có: ⚡ GHÉP NHANH (tự động gộp đồ thừa trong kho) +
  // chọn NỀN thủ công (gồm cả món ĐANG MẶC — ghép-lên-tại-chỗ; món đang mặc KHÔNG bị tiêu làm nguyên liệu).
  _mergeOverlay() {
    const card = this.root;
    const old = card.querySelector('.merge-pick'); if (old) old.remove();
    this.mergeSel = null;
    const pop = el('div', 'merge-pick', `<div class="mp-card">
      <div class="mp-h">⬆️ GHÉP ĐỒ <button class="mp-x">✕</button></div>
      <div class="mp-body"></div></div>`);
    card.appendChild(pop);
    requestAnimationFrame(() => pop.classList.add('show'));
    const close = () => pop.remove();
    pop.querySelector('.mp-x').onclick = close;
    pop.addEventListener('click', (e) => { if (e.target === pop) close(); });
    this._mergeRender(pop);
  },
  // (re)dựng nội dung trình ghép. Tách riêng để gọi lại sau quick-merge / chọn nền / ghép xong.
  _mergeRender(pop) {
    const body = pop.querySelector('.mp-body');
    const equippedList = SLOT_IDS.map(s => Meta.s.equipped[s]).filter(Boolean);
    const all = [...Meta.s.inv, ...equippedList];
    const readyN = Meta.mergeReadyCount();
    // thanh GHÉP NHANH: tự động gộp đồ thừa trong KHO (không đụng đồ đang mặc)
    const quick = `<button class="mp-quick ${readyN ? '' : 'off'}" ${readyN ? '' : 'disabled'}>
      <span class="mq-ic">⚡</span>
      <span class="mq-tx"><b>GHÉP NHANH</b><small>${readyN ? 'tự động gộp mọi đồ thừa trong kho' : 'chưa có gì để gộp tự động'}</small></span></button>`;
    // thanh xem trước khi đã chọn 1 NỀN
    let preview = '';
    const sel = this.mergeSel ? Meta._findGear(this.mergeSel) : null;
    if (sel) {
      const plan = Meta.mergeInfo(this.mergeSel);
      const tx = this._mergeText(sel, plan); const t = plan.target;
      const isEq = Meta.isEquippedGear(sel.uid);
      preview = `<div class="mg-bar" style="--rar:${RAR_HEX[t.rarity] || RAR_HEX[sel.rarity]}">
        <div class="mg-bar-top">
          <span class="mg-chip" style="--rar:${RAR_HEX[sel.rarity]}">${slotIcon(sel.slot)} ${sel.name}${itemPlus(sel) ? ` +${itemPlus(sel)}` : ''}${isEq ? ' 🛡️' : ''}</span>
          <span class="mg-arrow">→</span>
          <span class="mg-chip res">${tx.result || '—'}</span>
        </div>
        <div class="mg-bar-req">${tx.req} · <b>${plan.have}/${plan.need}</b> ${tx.ok ? '✓' : ''}</div>
        <div class="mg-bar-act">
          <button class="btn btn-secondary mp-cancel">✕ Bỏ chọn</button>
          <button class="btn ${tx.ok ? 'btn-primary' : 'btn-secondary'} mp-do" ${tx.ok ? '' : 'disabled style="opacity:.5"'}>⬆️ HỢP NHẤT</button>
        </div></div>`;
    }
    // lưới món NỀN: ghép-được lên đầu; mỗi thẻ ghi trạng thái + nhãn ĐANG MẶC. Tiêu hao chỉ tính từ kho.
    const sorted = all.slice().sort((a, b) =>
      (Meta.canMerge(b.uid) - Meta.canMerge(a.uid)) || (itemPower(b) - itemPower(a)));
    const cells = sorted.length ? sorted.map(it => {
      const canM = Meta.canMerge(it.uid);
      const plan = Meta.mergeInfo(it.uid);
      const isEq = Meta.isEquippedGear(it.uid);
      const isSel = this.mergeSel === it.uid;
      const status = canM ? `<span class="mp-ok">✓ Ghép được</span>`
        : `<span class="mp-need">${plan ? `${plan.have}/${plan.need} món` : '—'}</span>`;
      return `<button class="mp-cell rar-frame ${canM ? 'canmg' : 'dim'} ${isSel ? 'sel' : ''}" data-mg="${it.uid}" data-rar="${it.rarity}" style="--rar:${RAR_HEX[it.rarity]}">
        ${isEq ? '<span class="mp-eq">ĐANG MẶC</span>' : ''}
        <span class="mp-ic">${slotIcon(it.slot)}</span>
        <span class="mp-name">${it.name}${itemPlus(it) ? ` +${itemPlus(it)}` : ''}</span>
        <span class="mp-rar rar-badge">${RAR_NAME[it.rarity]}</span>
        ${status}
      </button>`;
    }).join('') : `<div class="ss-empty">Chưa có đồ để ghép — mở hộp ở Cửa Hàng để săn.</div>`;
    body.innerHTML = `
      ${quick}
      ${preview}
      <div class="mp-hint">Chọn 1 món làm <b>NỀN</b> để ghép lên. Đồ <b>đang mặc</b> ghép-lên-tại-chỗ được, nhưng không bị dùng làm nguyên liệu.</div>
      <div class="mp-grid">${cells}</div>`;
    // GHÉP NHANH
    const qb = body.querySelector('.mp-quick');
    if (qb && !qb.disabled) qb.onclick = () => {
      const r = Meta.quickMergeAll();
      if (r.count > 0) {
        const top = r.top ? ` · cao nhất ${RAR_NAME[r.top.rarity]}${r.top.plus ? ` +${r.top.plus}` : ''}` : '';
        toast(`⚡ Ghép nhanh ${r.count} lượt${top}`);
      } else toast('Không có gì để ghép nhanh.');
      this.mergeSel = null; this._mergeRender(pop); this.render();
    };
    // chọn / bỏ nền
    body.querySelectorAll('[data-mg]').forEach(n => n.onclick = () => {
      const uid = n.dataset.mg;
      if (!Meta.canMerge(uid)) {
        const plan = Meta.mergeInfo(uid);
        if (plan && plan.mode === 'low') toast(`Cần ${plan.need} món cùng rarity (đang có ${plan.have}).`);
        else toast('Cần thêm 1 món GIỐNG HỆT (cùng set + slot + cấp).');
        return;
      }
      this.mergeSel = (this.mergeSel === uid) ? null : uid; this._mergeRender(pop);
    });
    const cancel = body.querySelector('.mp-cancel'); if (cancel) cancel.onclick = () => { this.mergeSel = null; this._mergeRender(pop); };
    const doBtn = body.querySelector('.mp-do');
    if (doBtn && !doBtn.disabled) doBtn.onclick = () => {
      const r = Meta.merge(this.mergeSel); this.mergeSel = null;
      if (r) {
        const lbl = `${RAR_NAME[r.item.rarity]}${r.plus ? ` +${r.plus}` : ''}`;
        toast(r.ascend ? `⬆️ LÊN RARITY: ${lbl} ${r.item.name}!` : `⬆️ Hợp nhất → ${lbl} ${r.item.name}`);
      }
      this._mergeRender(pop); this.render();
    };
  },

  // picker đổi món cho 1 slot (overlay trong .ss-card → chỉ phủ Tủ Đồ). Dựng lại mỗi lần mở.
  _slotPicker(slot) {
    const eq = Meta.s.equipped[slot];
    const owned = Meta.s.inv.filter(it => it.slot === slot).sort((a, b) => itemPower(b) - itemPower(a));
    const bestU = Meta.bestUpgrades()[slot];                   // món NÊN MẶC (mạnh nhất) cho slot này
    const card = this.root;
    const old = card.querySelector('.slot-pick'); if (old) old.remove();
    // hàng món ĐANG MẶC (mốc so sánh) — hiển thị riêng ở đầu, không bấm đổi được vì đã mặc.
    const curRow = eq ? `<div class="sp-item cur on" style="--rar:${RAR_HEX[eq.rarity]}">
        <span class="sp-ic">${slotIcon(slot)}</span>
        <span class="sp-mid"><span class="sp-name">${eq.name}${itemPlus(eq) ? ` +${itemPlus(eq)}` : ''}</span>
          <span class="sp-stat">${statText(eq.statHint, eq.val)}</span></span>
        <span class="sp-tag">ĐANG MẶC</span></div>` : '';
    // mỗi lựa chọn trong kho: kèm chip so sánh ▲/▼/≈ với món đang mặc + dấu NÊN MẶC cho món mạnh nhất.
    const cmpTag = (it) => {
      const ev = Meta.equipEval(it.uid); if (!ev) return '';
      const best = bestU && bestU.uid === it.uid ? '<span class="sp-best">NÊN MẶC</span>' : '';
      if (!ev.cur) return `<span class="sp-cmp up">▲ Lấp trống</span>${best}`;
      if (ev.delta > 0) return `<span class="sp-cmp up">▲ +${ev.delta}</span>${best}`;
      if (ev.delta < 0) return `<span class="sp-cmp dn">▼ ${ev.delta}</span>`;
      return `<span class="sp-cmp eq">≈</span>`;
    };
    const rows = owned.length ? owned.map(it => `
      <button class="sp-item ${bestU && bestU.uid === it.uid ? 'rec' : ''}" data-pick="${it.uid}" style="--rar:${RAR_HEX[it.rarity]}">
        ${Meta.isNewGear(it.uid) ? '<span class="sp-new">MỚI</span>' : ''}
        <span class="sp-ic">${slotIcon(slot)}</span>
        <span class="sp-mid"><span class="sp-name">${it.name}${itemPlus(it) ? ` +${itemPlus(it)}` : ''}</span>
          <span class="sp-stat">${statText(it.statHint, it.val)}</span></span>
        ${cmpTag(it)}
      </button>`).join('')
      : `<div class="ss-empty">Chưa có ${slotName(slot)} khác — mở hộp để săn.</div>`;
    const pop = el('div', 'slot-pick', `<div class="sp-card">
      <div class="sp-h">${slotIcon(slot)} Đổi ${slotName(slot)} <button class="sp-x">✕</button></div>
      <div class="sp-list">${curRow}${rows}</div>
      ${eq ? '<button class="btn btn-secondary sp-off">Tháo ra</button>' : ''}
    </div>`);
    card.appendChild(pop);
    requestAnimationFrame(() => pop.classList.add('show'));
    const close = () => pop.remove();
    pop.querySelector('.sp-x').onclick = close;
    pop.addEventListener('click', (e) => { if (e.target === pop) close(); });
    pop.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => {
      const it = Meta.s.inv.find(x => x.uid === b.dataset.pick);
      if (it) { Meta.equip(it); toast('🥊 Đã mặc ' + it.name); }
      close(); this.render();
    });
    const off = pop.querySelector('.sp-off');
    if (off) off.onclick = () => { Meta.unequip(slot); toast('Đã tháo ' + slotName(slot)); close(); this.render(); };
  },
  // thẻ món trong KHO (Tủ Đồ). Khung viền + nền nhuộm theo rarity (rarityBadge). Ghép đã tách
  // sang trình GHÉP ĐỒ riêng (Capybara Go) → thẻ chỉ còn MẶC + Huỷ.
  itemCard(it, st = {}) {
    const set = SET_BY_ID[it.setId];
    const plus = itemPlus(it);
    const cls = st.recommend ? ' rec' : '';
    // SO SÁNH với món đang mặc cùng slot → guide người chơi mặc món mạnh hơn.
    const ev = st.ev; let cmp = '';
    if (ev) {
      if (!ev.cur) cmp = `<span class="it-cmp up">▲ Lấp ô trống</span>`;
      else if (ev.delta > 0) cmp = `<span class="it-cmp up">▲ Mạnh hơn +${ev.delta}</span>`;
      else if (ev.delta < 0) cmp = `<span class="it-cmp dn">▼ Yếu hơn ${ev.delta}</span>`;
      else cmp = `<span class="it-cmp eq">≈ Tương đương</span>`;
    }
    return `<div class="item rar-frame${cls}" data-rar="${it.rarity}" style="--rar:${RAR_HEX[it.rarity]}">
      ${st.isNew ? '<div class="it-new">MỚI</div>' : ''}
      <div class="it-rar rar-badge">${RAR_NAME[it.rarity]}${plus ? ` <b class="it-plus">+${plus}</b>` : ''}</div>
      <div class="it-gem">${rarityGems(it.rarity)}</div>
      <div class="it-top"><span class="it-ic">${ART('set.' + it.setId, slotIcon(it.slot), 'it-art')}</span><span class="it-name">${it.name}</span></div>
      <div class="it-set">${set ? set.name : ''} · ${slotName(it.slot)}</div>
      <div class="it-stat">${statText(it.statHint, it.val)}</div>
      ${cmp ? `<div class="it-cmp-row">${cmp}${st.recommend ? '<span class="it-best">NÊN MẶC</span>' : ''}</div>` : ''}
      <div class="it-act">
        <button class="btn it-eq ${ev && ev.delta > 0 ? 'up' : ''}" data-eq="${it.uid}">MẶC</button>
        <button class="btn it-rc" data-rc="${it.uid}">✨ Huỷ</button>
      </div></div>`;
  },

  // ---------- NÂNG CẤP: 3 CHỈ SỐ RAW (ATK / HP / DEF) — coin. SÁT THƯƠNG = ATK − DEF ----------
  _up(body) {
    const id = Meta.s.selectedHero; const hero = HERO_BY_ID[id]; const r = RARITY[hero.rarity];
    const d = Meta.derived(id);
    const ui = window.__SS && window.__SS.ui;
    const avatar = ui ? ui.heroAvatar(hero) : hero.emoji;
    const isImg = String(avatar).indexOf('av-img') !== -1;
    const atkVal = Math.round(d.combat.atkFlat);
    const defVal = Math.round(d.combat.defFlat);
    const EFF = { atk: 'Tăng sát thương mỗi đòn', hp: 'Tăng máu tối đa', def: 'Giảm sát thương nhận vào' };
    const bandCap = Meta.statBandCap(id);                       // trần cấp band hiện tại (cho mọi chỉ số)

    // 3 chỉ số: ATK / HP / DEF — nâng riêng bằng coin, NHƯNG bị "gate" ép nâng đều theo mốc.
    const cards = HERO_STATS.map(stat => {
      const sd = STAT_UP[stat];
      const lvl = Meta.statLevel(stat, id);
      const cost = Meta.statCost(stat, id);
      const cur = stat === 'hp' ? d.maxHp : (stat === 'atk' ? atkVal : defVal);
      const maxed = cost == null;
      const locked = Meta.statLocked(stat, id);                 // chạm trần band → chờ 2 chỉ số kia
      const cls = maxed ? 'maxed' : (locked ? 'locked' : '');
      const foot = maxed ? 'TỐI ĐA'
        : (locked ? `🔒 Chờ mốc ${bandCap}` : `🪙 ${cost}`);
      return `<button class="up3 ${cls}" data-stat="${stat}" style="--ac:${sd.accent}">
        <span class="up3-ic">${sd.icon}</span>
        <span class="up3-name">${sd.name.toUpperCase()}</span>
        <span class="up3-val">${stat === 'hp' ? '' : '+'}${cur}<small>Lv ${lvl}/${HERO_STAT_MAX}</small></span>
        <span class="up3-eff">${EFF[stat]}</span>
        <span class="up3-cost">${foot}</span>
      </button>`;
    }).join('');

    body.innerHTML = ICO(`<div class="up2">
      <div class="up2-hero" style="--rar:${r.color}">
        <div class="up2-av ${isImg ? '' : 'emoji'}">${avatar}</div>
        <div class="up2-meta">
          <div class="up2-name">${hero.emoji} ${hero.name}</div>
          <div class="up2-tag" style="color:${r.color}">${r.name}</div>
          <div class="up2-stats">
            <span class="u2s"><b>💥 +${atkVal}</b><small>ATK</small></span>
            <span class="u2s"><b>❤️ ${d.maxHp}</b><small>HP</small></span>
            <span class="u2s"><b>🛡️ +${defVal}</b><small>DEF</small></span>
          </div>
        </div>
      </div>
      ${this._milestoneBar(id)}
      <div class="up2-hint">💥 SÁT THƯƠNG = ATK − DEF (đối thủ) · ⚖️ NÂNG ĐỀU CẢ 3 để vượt mốc</div>
      <div class="up2-cards">${cards}</div>
    </div>`);

    const act = (fn, msg) => { if (fn()) { toast(msg); this.render(); } else toast('Không đủ coin.'); };
    body.querySelectorAll('.up3').forEach(b => b.onclick = () => {
      const stat = b.dataset.stat; const sd = STAT_UP[stat];
      if (b.classList.contains('maxed')) { toast('Đã tối đa!'); return; }
      if (b.classList.contains('locked')) {                    // gate: cho biết phải làm gì
        const need = HERO_STATS.filter(s => Meta.statLevel(s, id) < bandCap)
          .map(s => STAT_UP[s].icon).join(' ');
        toast(`⚖️ Nâng ${need} lên Lv ${bandCap} để mở mốc kế!`); return;
      }
      if (Meta.upgradeStat(stat, id)) {
        toast(`${sd.icon} +${sd.name}!`); this.render();
        const ui = window.__SS && window.__SS.ui;
        if (ui && ui.afterStatUpgrade) ui.afterStatUpgrade(stat);   // hoàn tất force tutorial khi nâng ATK
      } else toast('Không đủ coin.');
    });
    // nhận thưởng thanh tích luỹ
    const claimBtn = body.querySelector('.upms-claim');
    if (claimBtn) claimBtn.onclick = () => {
      let last = null, got = { coin: 0, gem: 0, shard: 0 };
      while (true) { const r2 = Meta.claimUpMilestone(id); if (!r2) break; last = r2;
        got.coin += r2.reward.coin || 0; got.gem += r2.reward.gem || 0; got.shard += r2.reward.shard || 0; }
      if (!last) return;
      const parts = [];
      if (got.coin) parts.push(`🪙 ${got.coin}`);
      if (got.gem) parts.push(`💎 ${got.gem}`);
      if (got.shard) parts.push(`🧩 ${got.shard}`);
      toast(`🎁 MỐC ${last.tier}: ${parts.join('  ')}`);
      if (ui) ui.renderTop();                                  // cập nhật ví coin/gem/shard
      this.render();
    };
  },

  // thanh ACCUMULATE: tiến độ tổng cấp 3 chỉ số → mốc thưởng (kiểu Evolution Tree Capybara Go)
  _milestoneBar(id) {
    const st = Meta.upMilestoneState(id);
    const max = UPGRADE_MILESTONES[UPGRADE_MILESTONES.length - 1].total;   // 90
    const fill = Math.max(0, Math.min(1, st.total / max)) * 100;
    const nodes = UPGRADE_MILESTONES.map(m => {
      const pos = (m.total / max) * 100;
      const done = st.claimed >= m.tier;
      const ready = !done && st.total >= m.total;               // đạt nhưng chưa nhận
      const cls = done ? 'done' : (ready ? 'ready' : 'future');
      return `<div class="upms-node ${cls}" style="left:${pos}%" title="Mốc ${m.tier} — Lv ${m.level} cả 3">
        <span class="upms-dot">${done ? '✓' : (ready ? '🎁' : m.tier)}</span>
      </div>`;
    }).join('');
    // dòng phần thưởng mốc kế (hoặc đã max)
    let footer;
    if (st.claimable) {
      footer = `<button class="upms-claim">🎁 NHẬN THƯỞNG MỐC ${st.claimed + 1}</button>`;
    } else if (st.next) {
      const rw = st.next.reward;
      const chips = [rw.coin && `🪙${rw.coin}`, rw.gem && `💎${rw.gem}`, rw.shard && `🧩${rw.shard}`]
        .filter(Boolean).join('  ');
      footer = `<div class="upms-next">Mốc ${st.next.tier} (Lv ${st.next.level} cả 3): <b>${chips}</b></div>`;
    } else {
      footer = `<div class="upms-next">🏆 Đã đạt mốc tối đa!</div>`;
    }
    return `<div class="upms">
      <div class="upms-head"><span>⚡ TÍCH LUỸ NÂNG CẤP</span><span class="upms-tot">Tổng cấp ${st.total}/${max}</span></div>
      <div class="upms-track"><div class="upms-fill" style="width:${fill}%"></div>${nodes}</div>
      ${footer}
    </div>`;
  },

  // ---------- TRIỆU HỒI / MỞ KHOÁ HERO ----------
  _sum(body) {
    const ui = window.__SS && window.__SS.ui;
    const cards = HEROES.map(h => {
      const r = RARITY[h.rarity]; const owned = Meta.owns(h.id);
      const sel = h.id === Meta.s.selectedHero;
      // chân dung 3D (portraits.js) cho hero đã sở hữu; chưa mở → ổ khoá. Fallback emoji nếu WebGL lỗi.
      const avatar = owned ? (ui ? ui.heroAvatar(h) : h.emoji) : '🔒';
      const isImg = String(avatar).indexOf('av-img') !== -1;
      const btn = owned
        ? `<button class="btn ${sel ? 'btn-secondary' : 'it-eq'} sc-btn" data-pick="${h.id}">${sel ? '✓ ĐANG CHỌN' : 'CHỌN'}</button>`
        : (h.premium
            ? `<button class="btn btn-secondary sc-btn" disabled>💎 PREMIUM</button>`
            : `<button class="btn btn-primary sc-btn" data-unlock="${h.id}">🧩 ${HERO_UNLOCK_SHARD}</button>`);
      return `<div class="sum-card ${owned ? '' : 'locked'}" style="--rar:${r.color}">
        <button class="sc-em ${isImg ? '' : 'emoji'}" data-info="${h.id}" aria-label="Xem ${h.name}">${avatar}<span class="sc-info">ⓘ</span></button>
        <div class="sc-name">${h.name}</div>
        <div class="up-sub">${owned ? '✓ Sở hữu' : r.name}</div>
        ${btn}</div>`;
    }).join('');
    body.innerHTML = ICO(`<div class="ss-note">🧩 ${Meta.s.shard} Mảnh · mở khoá hero (${HERO_UNLOCK_SHARD} mảnh) hoặc đổi sang đấu thủ đã có.</div>
      <div class="sum-grid">${cards}</div>`);
    // chạm AVATAR → mở popup thông tin hero (xem trước cả hero chưa sở hữu)
    body.querySelectorAll('[data-info]').forEach(n => n.onclick = (e) => {
      e.stopPropagation(); if (ui && ui.openHeroInfo) ui.openHeroInfo(n.dataset.info);
    });
    body.querySelectorAll('[data-pick]').forEach(n => n.onclick = () => {
      Meta.s.selectedHero = n.dataset.pick; Meta.save();
      if (window.__SS && window.__SS.game) window.__SS.game.showSolo(Meta.s.selectedHero);
      if (window.__SS && window.__SS.ui) window.__SS.ui.renderHome();
      this.render();
    });
    body.querySelectorAll('[data-unlock]').forEach(n => n.onclick = () => {
      const id = n.dataset.unlock;
      if (Meta.unlockHero(id)) { toast('🎉 Mở khoá ' + HERO_BY_ID[id].name + '!'); this.render(); }
      else toast(`Cần ${HERO_UNLOCK_SHARD} mảnh.`);
    });
  },
};
