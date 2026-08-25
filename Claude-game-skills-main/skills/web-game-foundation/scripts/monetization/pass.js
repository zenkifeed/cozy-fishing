// pass.js — BATTLE PASS (Ch.07 monetization Tier 1): track mùa (YYYY-MM), free + premium.
// XP từ mỗi trận (engine.finishMatch). 24 mốc · 120 XP/mốc. Premium mở bằng gem.
import { Meta } from './engine.js';

const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
const toast = (t) => window.__SS && window.__SS.ui && window.__SS.ui.toast(t);
// reward → icon + giá trị gọn (vừa 1 cột track ngang)
const rwIc = (r) => r.box ? '🎁' : r.gem ? '💎' : r.shard ? '🧩' : '🪙';
const rwVal = (r) => r.box ? 'HỘP' : '+' + (r.gem || r.shard || r.coin);

export const Pass = {
  modal: null,
  init() {
    if (this.modal) return;
    const m = el('div', 'ss-modal pass-modal');
    m.innerHTML = `
      <div class="ss-card">
        <div class="ss-head-bar"><span class="ss-h-title">🎫 BATTLE PASS</span><button class="ss-x">✕</button></div>
        <div class="ss-cur"></div>
        <div class="ss-body"></div>
      </div>`;
    document.getElementById('app').appendChild(m);
    this.modal = m;
    m.querySelector('.ss-x').onclick = () => this.hide();
    m.addEventListener('click', (e) => { if (e.target === m) this.hide(); });
  },
  open() { this.init(); this.modal.classList.add('show'); this.render(); },
  hide() { this.modal && this.modal.classList.remove('show'); },

  render() {
    const s = Meta.s; const info = Meta.passInfo();
    this.modal.querySelector('.ss-cur').innerHTML =
      `<span class="pill">💎 ${s.gem}</span><span class="pill">🎫 Mốc ${info.tier}/${info.max}</span><span class="pill">📅 ${info.season}</span>`;
    const claimed = new Set(info.claimed);
    // 1 ô phần thưởng trong track ngang (free hàng trên / premium hàng dưới). ready=có thể nhận.
    const cell = (prefix, t, r, unlocked) => {
      const key = prefix + t, isPrem = prefix === 'p';
      let state, badge;
      if (claimed.has(key)) { state = 'claimed'; badge = '<span class="pthc-chk">✓</span>'; }
      else if (unlocked) { state = 'ready'; badge = '<span class="pthc-badge">NHẬN</span>'; }
      else { state = 'locked'; badge = '<span class="pthc-lock">🔒</span>'; }
      return `<div class="pth-cell ${isPrem ? 'prem ' : ''}${state}"${state === 'ready' ? ` data-c="${key}"` : ''}>
        <span class="pthc-ic">${rwIc(r)}</span><span class="pthc-v">${rwVal(r)}</span>${badge}</div>`;
    };
    const cols = [];
    for (let t = 1; t <= info.max; t++) {
      const reached = t <= info.tier;
      const fr = Meta.passReward(t, false), pr = Meta.passReward(t, true);
      cols.push(`<div class="pth-col${t === info.tier ? ' cur' : ''}${reached ? ' done' : ''}">
        <div class="pth-tier">${t}</div>
        ${cell('f', t, fr, reached)}
        ${cell('p', t, pr, reached && info.premium)}
      </div>`);
    }
    const buy = info.premium ? `<div class="ss-note" style="text-align:center;color:var(--mint)">✓ Đã mở Premium mùa này</div>`
      : `<button class="btn btn-primary pass-buy">MỞ PREMIUM · 💎 250</button>`;
    this.modal.querySelector('.ss-body').innerHTML = `
      <div class="pass-head">
        <div class="ss-sec-h">Mốc ${info.tier} · ${info.into}/${info.perTier} XP</div>
        <div class="pass-xpbar"><span style="width:${Math.round(info.into / info.perTier * 100)}%"></span></div>
        <div class="ss-note">+30 XP mỗi trận thắng · +15 thua.</div>
      </div>
      ${buy}
      <div class="pth-legend"><span class="pthl free">🆓 FREE (trên)</span><span class="pthl prem">👑 PREMIUM (dưới)</span></div>
      <div class="pass-track-h"><div class="pth-scroll">${cols.join('')}</div></div>`;
    const body = this.modal.querySelector('.ss-body');
    // tự cuộn tới mốc hiện tại (canh giữa) — kiểu Clash Royale/Capybara Go
    const sc = body.querySelector('.pth-scroll'), cur = sc && sc.querySelector('.pth-col.cur');
    if (sc && cur) sc.scrollLeft = Math.max(0, cur.offsetLeft - (sc.clientWidth - cur.clientWidth) / 2);
    const pb = body.querySelector('.pass-buy');
    if (pb) pb.onclick = () => { const r = Meta.buyPassPremium(); if (r && r.ok) { toast('🎫 Đã mở Premium!'); this.render(); } else toast('Không đủ gem (💎 250).'); };
    body.querySelectorAll('.pth-cell.ready').forEach(n => n.onclick = () => {
      const key = n.dataset.c; const premium = key[0] === 'p'; const tier = +key.slice(1);
      const r = Meta.claimPass(tier, premium);
      const ui = window.__SS && window.__SS.ui;
      if (r && r.ok) {
        // box → màn ĐẬP HỘP lộ đồ THẬT (đã mở sẵn ở engine, full cinematic); quà tiền → màn reveal chung.
        if (r.box && ui) ui.boxReveal(r.box);
        else if (ui) ui.rewardReveal({ emoji: premium ? '👑' : '🎫', title: 'NHẬN MỐC BATTLE PASS!', subtitle: `${premium ? '👑 PREMIUM' : '🆓 FREE'} · Mốc ${tier}`, parts: ui._partsFromReward(r.reward) });
        this.render();
        if (ui) { ui.renderTop(); ui.renderNavBadges(); }   // cập nhật dải Battle Pass (badge "mốc chờ nhận")
      } else toast('Chưa nhận được.');
    });
  },
};
