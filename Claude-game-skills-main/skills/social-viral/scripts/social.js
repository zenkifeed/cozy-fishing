// social.js — LỚP VIRAL: brag/share card + thách đấu (Ch.08 "fatality là khoảnh khắc viral").
// Sau mỗi chiến thắng, dựng 1 tấm "khoe chiến tích" trên canvas riêng (KHÔNG chụp WebGL —
// vẽ lại tất định để chia sẻ luôn đẹp & nhẹ) rồi đẩy qua Web Share API (kèm ảnh) hoặc
// fallback tải PNG / copy caption. Đây là vòng lặp lan truyền chính của game.
import { COLORS, RARITY, LEAGUES, HEROES, encodeChallenge, decodeChallenge } from './data.js';
import { Meta } from './engine.js';
import { Net } from './net.js';

const W = 720, H = 1280;           // 9:16 — vừa story/reels
const roundRect = (x, px, py, w, h, r) => {
  x.beginPath(); x.moveTo(px + r, py);
  x.arcTo(px + w, py, px + w, py + h, r); x.arcTo(px + w, py + h, px, py + h, r);
  x.arcTo(px, py + h, px, py, r); x.arcTo(px, py, px + w, py, r); x.closePath();
};
// mã thách đấu GIẢI MÃ ĐƯỢC: gói index 2 hero (người thắng + đối thủ) → bạn bè nhập lại để rematch.
function challengeCode(p, b) {
  const wi = Math.max(0, HEROES.indexOf(p)), oi = Math.max(0, HEROES.indexOf(b));
  return encodeChallenge(wi, oi);
}

export const Social = {
  modal: null, canvas: null, video: null, lastBlob: null, lastCaption: null,
  clip: null, hasClip: false, _clipUrl: null,

  init() {
    if (this.modal) return;
    const m = document.createElement('div'); m.id = 'share-modal';
    m.innerHTML = `
      <div class="sm-card">
        <div class="sm-title">KHOE CHIẾN TÍCH</div>
        <video class="sm-video hidden" muted loop playsinline autoplay></video>
        <canvas class="sm-canvas" width="${W}" height="${H}"></canvas>
        <div class="sm-hint hidden">🔊 chạm để bật/tắt tiếng</div>
        <div class="sm-actions">
          <button class="btn btn-primary sm-share">📤 CHIA SẺ</button>
          <button class="btn btn-secondary sm-save">⬇️ LƯU ẢNH</button>
          <button class="btn sm-copy">📋 COPY</button>
        </div>
        <button class="sm-close">Đóng ✕</button>
      </div>`;
    document.getElementById('app').appendChild(m);
    this.modal = m;
    this.canvas = m.querySelector('.sm-canvas');
    this.video = m.querySelector('.sm-video');
    this.hint = m.querySelector('.sm-hint');
    this.shareBtn = m.querySelector('.sm-share');
    this.saveBtn = m.querySelector('.sm-save');
    // chạm video → bật/tắt tiếng (preview phải muted mới autoplay được; người chơi tự mở để nghe "CHÁT")
    this.video.onclick = () => { this.video.muted = !this.video.muted; if (!this.video.muted) this.video.play().catch(() => {}); };
    m.querySelector('.sm-close').onclick = () => this.hide();
    this.shareBtn.onclick = () => this.share();
    this.saveBtn.onclick = () => this.save();
    m.querySelector('.sm-copy').onclick = () => this.copy();
    m.addEventListener('click', (e) => { if (e.target === m) this.hide(); });
  },

  // dựng "khoe" cho 1 kết quả thắng. result = object từ Meta.finishMatch (có winStreak, rank...).
  // clip = {blob,url,type,ext} clip kết liễu đã quay (main.js) → nếu có thì KHOE nguyên video.
  async open(result, playerHero, botHero, clip) {
    this.init();
    try { await document.fonts.ready; } catch {}
    const code = challengeCode(playerHero, botHero);
    this.lastCode = code;
    this.draw(result, playerHero, botHero, code);   // luôn vẽ card: làm poster + fallback share ảnh
    this.lastCaption = this.caption(result, playerHero, botHero, code);
    this.canvas.toBlob((b) => { this.lastBlob = b; }, 'image/png');
    this.setClip(clip);
    // ĐĂNG mã thách đấu lên server → bạn bè nhập mã sẽ thấy ĐÚNG tên người khoe (viral thật)
    if (Net.online) Net.postChallenge(Math.max(0, HEROES.indexOf(playerHero)), Math.max(0, HEROES.indexOf(botHero)), result.winStreak || 1, Net.name);
    this.modal.classList.add('show');
    if (this.hasClip) { try { this.video.currentTime = 0; await this.video.play(); } catch {} }
  },

  // gắn clip kết liễu vào modal (hoặc gỡ nếu không quay được). Đổi UI giữa "video" và "ảnh card".
  setClip(clip) {
    if (this._clipUrl) { try { URL.revokeObjectURL(this._clipUrl); } catch {} this._clipUrl = null; }
    this.clip = (clip && clip.blob && clip.blob.size) ? clip : null;
    this.hasClip = !!this.clip;
    const v = this.video, cv = this.canvas;
    if (this.hasClip) {
      this._clipUrl = this.clip.url || URL.createObjectURL(this.clip.blob);
      try { v.poster = this.canvas.toDataURL('image/png'); } catch {}   // khung không trống khi video chưa decode
      v.muted = true; v.src = this._clipUrl;
      v.classList.remove('hidden'); cv.classList.add('hidden'); this.hint.classList.remove('hidden');
      this.shareBtn.textContent = '📤 CHIA SẺ VIDEO';
      this.saveBtn.textContent = '⬇️ LƯU VIDEO';
    } else {
      try { v.removeAttribute('src'); v.load(); } catch {}
      v.classList.add('hidden'); cv.classList.remove('hidden'); this.hint.classList.add('hidden');
      this.shareBtn.textContent = '📤 CHIA SẺ';
      this.saveBtn.textContent = '⬇️ LƯU ẢNH';
    }
  },
  hide() { if (!this.modal) return; this.modal.classList.remove('show'); try { this.video && this.video.pause(); } catch {} },

  // ---------------- NHẬP MÃ THÁCH ĐẤU (rematch) ----------------
  openChallengeInput() {
    if (!this.challModal) {
      const m = document.createElement('div'); m.id = 'chall-modal';
      m.innerHTML = `
        <div class="chal-card">
          <div class="chal-title">🎟️ THÁCH ĐẤU</div>
          <div class="chal-sub">Nhập mã bạn bè khoe (vd <b>${this.lastCode || 'ABC-DEF'}</b>) để đấu lại chính đối thủ đó.</div>
          <input class="chal-input" maxlength="7" placeholder="ABC-DEF" autocomplete="off" spellcheck="false">
          <div class="chal-preview"></div>
          <div class="chal-actions">
            <button class="btn btn-primary chal-go" disabled>ĐẤU!</button>
            <button class="btn chal-close">Đóng</button>
          </div>
        </div>`;
      document.getElementById('app').appendChild(m);
      this.challModal = m;
      const input = m.querySelector('.chal-input'), prev = m.querySelector('.chal-preview'), go = m.querySelector('.chal-go');
      input.oninput = () => {
        const raw = input.value;
        const d = decodeChallenge(raw);
        if (d) {
          prev.innerHTML = `vs <b>${d.oppHero.emoji} ${d.oppHero.name}</b> — đối thủ mà ${d.winnerHero.emoji} ${d.winnerHero.name} đã hạ`;
          prev.className = 'chal-preview ok'; go.disabled = false; this._decoded = d;
          // online: tra server để hiện ĐÚNG tên người chơi đã khoe + số lượt bị thách
          if (Net.online) {
            const code = (raw || '').toUpperCase();
            Net.getChallenge(code).then(r => {
              if (r && r.challenge && this._decoded && input.value.toUpperCase().replace(/[^A-Z0-9\-]/g, '') === code.replace(/[^A-Z0-9\-]/g, '')) {
                const c = r.challenge;
                prev.innerHTML = `🔥 <b>${c.winnerName}</b> thách bạn hạ ${d.oppHero.emoji} ${d.oppHero.name}!${c.streak > 1 ? ` (chuỗi ${c.streak})` : ''} <span class="chal-plays">· ${c.plays} người đã thử</span>`;
              }
            });
          }
        } else { prev.textContent = raw.length >= 3 ? '❌ Mã không hợp lệ' : ''; prev.className = 'chal-preview'; go.disabled = true; this._decoded = null; }
      };
      go.onclick = () => { if (this._decoded) { this.hideChallenge(); window.__SS.game.startChallenge(this._decoded); } };
      m.querySelector('.chal-close').onclick = () => this.hideChallenge();
      m.addEventListener('click', (e) => { if (e.target === m) this.hideChallenge(); });
    }
    this.challModal.querySelector('.chal-input').value = '';
    this.challModal.querySelector('.chal-preview').textContent = '';
    this.challModal.querySelector('.chal-go').disabled = true;
    this.challModal.classList.add('show');
  },
  hideChallenge() { this.challModal && this.challModal.classList.remove('show'); },

  caption(r, p, b, code) {
    const fin = r.stats && r.stats.fatality ? `FATALITY ${p.fatality}` : 'K.O.';
    const streak = r.winStreak > 1 ? ` 🔥 chuỗi ${r.winStreak} thắng!` : '';
    return `Tôi vừa ${fin} hạ gục ${b.name} trong SLAPSTICK! 🥊${streak}\nDám thách đấu lại? Mã: ${code}\n#SLAPSTICK #VảĐi`;
  },

  // ---------------- VẼ CARD ----------------
  draw(r, p, b, code) {
    const x = this.canvas.getContext('2d');
    const fatal = !!(r.stats && r.stats.fatality);
    x.clearRect(0, 0, W, H);

    // nền: radial maroon→ink + halftone + speed lines
    const g = x.createRadialGradient(W / 2, H * 0.34, 60, W / 2, H * 0.4, H * 0.7);
    g.addColorStop(0, '#5a1226'); g.addColorStop(.5, COLORS.maroon); g.addColorStop(1, COLORS.ink);
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.save(); x.globalAlpha = .10; x.fillStyle = COLORS.ink;
    for (let yy = 0; yy < H; yy += 16) for (let xx = (yy % 32); xx < W; xx += 16) { x.beginPath(); x.arc(xx, yy, 1.6, 0, 7); x.fill(); }
    x.restore();
    x.save(); x.translate(W / 2, H * 0.40); x.globalAlpha = .06; x.strokeStyle = COLORS.cream; x.lineWidth = 8;
    for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; x.beginPath(); x.moveTo(Math.cos(a) * 120, Math.sin(a) * 120); x.lineTo(Math.cos(a) * 900, Math.sin(a) * 900); x.stroke(); }
    x.restore();

    // header SLAPSTICK
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '900 48px Bungee, Inter, sans-serif';
    x.fillStyle = COLORS.slap; x.shadowColor = COLORS.ink; x.shadowOffsetX = 3; x.shadowOffsetY = 4; x.shadowBlur = 0;
    this.textTrack(x, 'SLAP', W / 2 - 78, 92, 4); x.fillStyle = COLORS.pow; this.textTrack(x, 'STICK', W / 2 + 86, 92, 4);
    x.shadowColor = 'transparent';
    x.font = '700 22px "Space Mono", monospace'; x.fillStyle = COLORS.cream; x.globalAlpha = .8;
    x.fillText('— ĐẤU TRƯỜNG VẢ MẶT —', W / 2, 132); x.globalAlpha = 1;

    // banner kết quả (xiên)
    x.save(); x.translate(W / 2, 250); x.rotate(-0.06);
    const word = fatal ? 'FATALITY!' : 'K.O.!';
    roundRect(x, -300, -60, 600, 120, 22); x.fillStyle = COLORS.ink; x.fill();
    x.lineWidth = 7; x.strokeStyle = fatal ? COLORS.slap : COLORS.pow; x.stroke();
    x.font = `900 ${fatal ? 78 : 92}px Bungee, Inter, sans-serif`;
    x.fillStyle = fatal ? COLORS.slap : COLORS.pow;
    x.shadowColor = 'rgba(255,59,48,.6)'; x.shadowBlur = fatal ? 26 : 0;
    x.fillText(word, 0, 6); x.shadowBlur = 0; x.restore();

    // ----- winner badge -----
    const r0 = RARITY[p.rarity];
    const cy = 470, rad = 122;
    x.beginPath(); x.arc(W / 2, cy, rad + 8, 0, 7); x.fillStyle = COLORS.ink; x.fill();
    x.beginPath(); x.arc(W / 2, cy, rad, 0, 7); x.fillStyle = r0.color; x.fill();
    x.lineWidth = 8; x.strokeStyle = COLORS.ink; x.stroke();
    x.font = '150px serif'; x.fillText(p.emoji, W / 2, cy + 8);
    // tên winner
    x.font = '900 52px Bungee, Inter, sans-serif'; x.fillStyle = COLORS.cream;
    x.shadowColor = COLORS.ink; x.shadowOffsetX = 3; x.shadowOffsetY = 3;
    x.fillText(p.name.toUpperCase(), W / 2, cy + rad + 62); x.shadowColor = 'transparent';
    // rarity pill
    x.font = '700 22px "Space Mono", monospace';
    const rw = x.measureText(r0.name.toUpperCase()).width + 40;
    roundRect(x, W / 2 - rw / 2, cy + rad + 86, rw, 36, 18); x.fillStyle = r0.color; x.fill();
    x.fillStyle = COLORS.ink; x.fillText(r0.name.toUpperCase(), W / 2, cy + rad + 105);

    // "đã vả gục" + loser
    x.font = '700 26px "Space Mono", monospace'; x.fillStyle = COLORS.blush;
    x.fillText('đã vả gục', W / 2, 760);
    x.font = '900 36px Bungee, Inter, sans-serif'; x.fillStyle = COLORS.cream;
    x.fillText(`${b.emoji} ${b.name}`, W / 2, 800);

    // ----- stat chips -----
    const lg = Meta.league();
    const chips = [];
    if (r.winStreak > 1) chips.push(['🔥', `CHUỖI ${r.winStreak}`]);
    if (r.stats && r.stats.perfectDodges) chips.push(['✨', `${r.stats.perfectDodges} NÉ PERFECT`]);
    if (r.stats && r.stats.maxCombo > 1) chips.push(['🎵', `COMBO x${r.stats.maxCombo}`]);
    chips.push([lg.icon, `HẠNG ${lg.name.toUpperCase()}`]);
    if (r.rankAfter) chips.push(['📊', `TOP #${r.rankAfter}`]);
    this.drawChips(x, chips.slice(0, 4), 858);

    // ----- challenge code box -----
    x.save(); x.translate(W / 2, 1010);
    roundRect(x, -290, -52, 580, 104, 18); x.fillStyle = 'rgba(22,6,11,.85)'; x.fill();
    x.lineWidth = 5; x.strokeStyle = COLORS.pow; x.setLineDash([14, 9]); x.stroke(); x.setLineDash([]);
    x.font = '700 20px "Space Mono", monospace'; x.fillStyle = COLORS.cream; x.globalAlpha = .8;
    x.fillText('MÃ THÁCH ĐẤU', 0, -22); x.globalAlpha = 1;
    x.font = '900 50px Bungee, Inter, sans-serif'; x.fillStyle = COLORS.pow;
    this.textTrack(x, code, 0, 20, 6); x.restore();

    // footer CTA
    x.font = '900 30px Bungee, Inter, sans-serif'; x.fillStyle = COLORS.slap;
    x.fillText('DÁM VẢ LẠI TÔI KHÔNG?', W / 2, 1140);
    x.font = '700 22px "Space Mono", monospace'; x.fillStyle = COLORS.cream; x.globalAlpha = .85;
    x.fillText('Tải SLAPSTICK & nhập mã trên ▲', W / 2, 1180); x.globalAlpha = 1;
  },

  // chữ có letter-spacing canh giữa
  textTrack(x, str, cx, cy, track) {
    const widths = [...str].map(ch => x.measureText(ch).width + track);
    const total = widths.reduce((a, b) => a + b, 0) - track;
    let px = cx - total / 2;
    const baseAlign = x.textAlign; x.textAlign = 'left';
    for (let i = 0; i < str.length; i++) { x.fillText(str[i], px, cy); px += widths[i]; }
    x.textAlign = baseAlign;
  },
  drawChips(x, chips, cy) {
    x.font = '700 22px "Space Mono", monospace';
    const pad = 24, gap = 12, h = 50, maxW = W - 44;
    const ws = chips.map(([ic, t]) => x.measureText(t).width + pad * 2 + 28);
    const total = ws.reduce((a, b) => a + b, 0) + gap * (chips.length - 1);
    const scale = Math.min(1, maxW / total);   // auto-thu nhỏ để luôn lọt khung
    x.save(); x.translate(W / 2, cy); x.scale(scale, scale); x.translate(-W / 2, -cy);
    let px = W / 2 - total / 2;
    chips.forEach(([ic, t], i) => {
      roundRect(x, px, cy - h / 2, ws[i], h, h / 2); x.fillStyle = COLORS.maroon; x.fill();
      x.lineWidth = 3.5; x.strokeStyle = COLORS.ink; x.stroke();
      x.textAlign = 'left'; x.font = '24px serif'; x.fillStyle = COLORS.cream;
      x.fillText(ic, px + pad - 6, cy + 1);
      x.font = '700 22px "Space Mono", monospace'; x.fillStyle = COLORS.pow;
      x.fillText(t, px + pad + 28, cy + 1);
      x.textAlign = 'center'; px += ws[i] + gap;
    });
    x.restore();
  },

  // ---------------- CHIA SẺ ----------------
  blob() { return new Promise(res => this.canvas.toBlob(b => res(b), 'image/png')); },
  // có clip kết liễu → ưu tiên share NGUYÊN VIDEO (viral hơn ảnh); không thì share card ảnh.
  async share() { if (this.hasClip && await this.shareVideo()) return; await this.shareImage(); },
  async save() { if (this.hasClip) return this.saveVideo(); return this.saveImage(); },

  // share file video qua Web Share API (mobile). Trả true nếu đã xử lý xong (kể cả huỷ/fallback).
  async shareVideo() {
    const c = this.clip; if (!c || !c.blob) return false;
    const file = new File([c.blob], 'slapstick-ketlieu.' + (c.ext || 'webm'), { type: c.type || c.blob.type || 'video/webm' });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ title: 'SLAPSTICK', text: this.lastCaption, files: [file] });
        return true;
      }
    } catch (e) { if (e && e.name === 'AbortError') return true; }
    // không share được file video → tải clip về để tự đăng Reels/TikTok/Story
    this.saveVideo();
    this.toast('Đã lưu clip kết liễu — đăng lên Reels/TikTok nhé! 🔥');
    return true;
  },
  saveVideo() {
    const c = this.clip; if (!c || !c.blob) return;
    const url = c.url || URL.createObjectURL(c.blob);
    const a = document.createElement('a'); a.href = url; a.download = 'slapstick-ketlieu.' + (c.ext || 'webm');
    document.body.appendChild(a); a.click(); a.remove();
    this.toast('Đã lưu clip kết liễu 📥');
  },

  async shareImage() {
    const blob = this.lastBlob || await this.blob();
    const file = new File([blob], 'slapstick-ko.png', { type: 'image/png' });
    const data = { title: 'SLAPSTICK', text: this.lastCaption, files: [file] };
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share(data); return; }
      if (navigator.share) { await navigator.share({ title: data.title, text: data.text }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    this.saveImage(); // không hỗ trợ Web Share → tải ảnh để người chơi tự đăng
    this.toast('Đã lưu ảnh — đăng lên story nhé!');
  },
  async saveImage() {
    const blob = this.lastBlob || await this.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'slapstick-ko.png';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    this.toast('Đã lưu ảnh 📥');
  },
  async copy() {
    try { await navigator.clipboard.writeText(this.lastCaption); this.toast('Đã copy lời khoe 📋'); }
    catch { this.toast('Không copy được — thử Lưu ảnh'); }
  },
  toast(t) { if (window.__SS && window.__SS.ui) window.__SS.ui.toast(t); },
};
