// sound.js — JUICE âm thanh bằng Web Audio synth (KHÔNG cần file asset).
// Toàn bộ "tiếng CHÁT" tổng hợp runtime: crack (noise) + thump (sine) cho cú tát,
// whoosh khi vung, ding khi perfect, boom khi KO, stinger khi fatality.
// Fail-safe tuyệt đối: không hỗ trợ / lỗi / muted → no-op im lặng, không bao giờ throw.
// Autoplay policy: AudioContext "mở khóa" ở cử chỉ chạm đầu tiên (nút CHƠI là 1 gesture).

let ctx = null, master = null, muted = false, noHaptic = false, tapsBound = false;

function ensure() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  } catch (_) { ctx = null; }
  return ctx;
}
const T = () => ctx.currentTime;
const clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;

// buffer nhiễu trắng (cache theo độ dài làm tròn ms để đỡ tạo lại)
const _noiseCache = new Map();
function noiseBuffer(dur) {
  const key = Math.round(dur * 1000);
  if (_noiseCache.has(key)) return _noiseCache.get(key);
  const n = Math.max(1, Math.floor((ctx.sampleRate || 44100) * dur));
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  _noiseCache.set(key, buf);
  return buf;
}

// tone: dao động (sine/square/...) có thể trượt cao độ + bao biên giảm dần
function tone(freq, dur, type = 'sine', vol = 0.3, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t = T() + delay;
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.03);
}

// noise: nhiễu qua filter (band/high/low-pass) + trượt tần số → whoosh/crack
function noise(dur, { type = 'bandpass', freq = 1200, q = 0.7, vol = 0.3, slideTo = null, delay = 0 } = {}) {
  if (!ctx || muted) return;
  const t = T() + delay;
  const src = ctx.createBufferSource(); src.buffer = noiseBuffer(dur + 0.02);
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (slideTo) f.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master); src.start(t); src.stop(t + dur + 0.03);
}

// ----- phát hiện & phân loại phần tử bấm được (cho bindTaps) -----
// độ rung (ms) theo loại tương tác — đủ "nảy" mà không khó chịu
const HAPTIC = { tap: 8, toggle: 8, select: 12, primary: 16, back: 10, reward: [0, 14, 26, 14] };

// ----- HAPTIC NATIVE (iOS/Android qua Capacitor) -----
// iOS WKWebView KHÔNG hỗ trợ navigator.vibrate (Apple chưa từng implement Vibration API)
// → rung phải đi qua Taptic Engine native bằng plugin @capacitor/haptics. Plugin tự đăng ký
// ở window.Capacitor.Plugins.Haptics khi chạy trong app. Web/Android browser thì rơi về
// navigator.vibrate như cũ. Fail-safe tuyệt đối: thiếu plugin / không native / lỗi → no-op.
function nativeHaptics() {
  try {
    const C = (typeof window !== 'undefined') && window.Capacitor;
    if (!C || (typeof C.isNativePlatform === 'function' && !C.isNativePlatform())) return null;
    return (C.Plugins && C.Plugins.Haptics) || null;
  } catch (_) { return null; }
}

// quy pattern navigator.vibrate (ms, hoặc mảng [rung,nghỉ,…]) về cú impact Taptic phù hợp:
// lấy đỉnh độ rung → chọn LIGHT/MEDIUM/HEAVY; mẫu nhiều nhịp (crit/KO/reward) nảy thêm 1 lần.
function impactFromPattern(H, pattern) {
  try {
    const arr = Array.isArray(pattern) ? pattern : [pattern];
    const pulses = arr.filter((v) => typeof v === 'number' && v > 0);
    const peak = pulses.length ? Math.max(...pulses) : 0;
    const style = peak >= 30 ? 'HEAVY' : peak >= 14 ? 'MEDIUM' : 'LIGHT';
    H.impact({ style });
    if (pulses.length >= 2) setTimeout(() => { try { H.impact({ style }); } catch (_) {} }, 90);
  } catch (_) {}
}

// selector phần tử tương tác: tag gốc (mọi nút đã là <button>) + div bind onclick động
// (.eq-slot/.sm-video/.ms-item là <div>, và data-* đánh dấu mục bấm được) — vì el.onclick=… KHÔNG hiện ở [onclick]
const CLICK_SEL = 'button,a[href],[role="button"],summary,' +
  '.eq-slot,.sm-video,.ms-item,[data-pick],[data-slot],[data-skin],[data-c],[data-t],[data-tr]';

function findClickable(t) {
  if (!t || t.nodeType !== 1) return null;
  const hit = t.closest(CLICK_SEL);
  if (hit) return hit;
  // dự phòng: div bind onclick động không khớp selector → bắt theo cursor:pointer
  for (let n = t, i = 0; n && n !== document.body && i < 5; n = n.parentElement, i++) {
    try { if (getComputedStyle(n).cursor === 'pointer') return n; } catch (_) { break; }
  }
  return null;
}

function isDisabled(el) {
  return el.disabled === true ||
    !!el.closest('[disabled],[aria-disabled="true"],.disabled');
}

function kindOf(el) {
  if (el.matches('.ft-claim,.q-claim,.crown-claim,.login-claim,.lp-claim,.pt-claim,.gacha-go')) return 'reward';
  if (el.matches('.btn-play,.btn-primary,.action-btn,.move-btn,.set-confirm,.set-danger')) return 'primary';
  if (el.matches('[class*="-back"],[class*="-close"],.set-x,.ms-x,.set-cancel,.r-home,.eu-later')) return 'back';
  if (el.matches('.ss-tab,.ms-item,.mode-btn,.fun-toggle')) return 'toggle';
  if (el.matches('.hero-card,.shop-item,.sp-item,.eq-slot,.info-chip,[data-pick],[data-skin]')) return 'select';
  return 'tap';
}

export const Sound = {
  init() {
    try {
      muted = localStorage.getItem('ss_muted') === '1';
      noHaptic = localStorage.getItem('ss_haptic') === '0';
    } catch (_) {}
    const unlock = () => { const c = ensure(); if (c && c.state === 'suspended') c.resume().catch(() => {}); };
    ['pointerdown', 'keydown', 'touchstart'].forEach(e => addEventListener(e, unlock, { passive: true }));
    this.bindTaps();           // sound + haptic cho MỌI nút bấm (delegated, 1 listener)
  },
  get isMuted() { return muted; },
  get isHaptic() { return !noHaptic; },
  toggle() {
    muted = !muted;
    try { localStorage.setItem('ss_muted', muted ? '1' : '0'); } catch (_) {}
    // nền đám đông là source CHẠY SUỐT → phải tắt tay khi mute (tone/noise tự no-op, nền thì không)
    if (this._bedGain) try { this._bedGain.gain.value = muted ? 0 : this._bedGain.gain.value; } catch (_) {}
    if (!muted) { const c = ensure(); if (c && c.state === 'suspended') c.resume().catch(() => {}); }
    return muted;
  },
  toggleHaptic() {
    noHaptic = !noHaptic;
    try { localStorage.setItem('ss_haptic', noHaptic ? '0' : '1'); } catch (_) {}
    if (!noHaptic) this.vibrate(14);   // rung xác nhận khi vừa bật lại
    return !noHaptic;
  },
  // rung fail-safe: pattern là ms hoặc mảng [rung,nghỉ,...]; không hỗ trợ/tắt → no-op
  // iOS → Taptic Engine native; còn lại → navigator.vibrate (Android browser).
  vibrate(pattern) {
    if (noHaptic) return;
    const H = nativeHaptics();
    if (H) { impactFromPattern(H, pattern); return; }
    try { if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(pattern); } catch (_) {}
  },

  // nút bật/tắt tiếng (inline-style, không đụng style.css để tránh xung đột)
  mountToggle() {
    if (typeof document === 'undefined' || document.getElementById('mute-btn')) return;
    const b = document.createElement('button');
    b.id = 'mute-btn'; b.type = 'button'; b.textContent = muted ? '🔇' : '🔊';
    b.style.cssText = 'position:absolute;top:calc(env(safe-area-inset-top,6px) + 8px);left:8px;z-index:24;' +
      'width:32px;height:32px;border-radius:9px;background:rgba(22,6,11,.66);border:2px solid #16060b;' +
      'font-size:.95rem;line-height:1;opacity:.62;cursor:pointer;color:#fff3e2;padding:0;';
    b.onclick = () => { b.textContent = this.toggle() ? '🔇' : '🔊'; };
    (document.getElementById('app') || document.body).appendChild(b);
  },

  // ----- bộ tiếng trận đấu -----
  whoosh() {
    if (!ensure()) return;
    const p = 0.85 + Math.random() * 0.3;                  // mỗi cú vung khác nhau, không "robot"
    noise(0.18, { type: 'bandpass', freq: 600 * p, slideTo: 2600 * p, q: 0.6, vol: 0.16 });
    noise(0.10, { type: 'highpass', freq: 1800 * p, slideTo: 3400 * p, vol: 0.05 });   // lớp "xé gió" mảnh
  },
  // cú tát: SNAP (click giòn) + crack (noise hi) + thump (sine trầm), crit thêm tầng phụ.
  // p = biến thiên cao độ ±10% mỗi cú → chuỗi tát không nghe lặp máy móc (gamefeel).
  slap(sev = 'med') {
    if (!ensure()) return;
    const v = sev === 'crit' ? 0.5 : sev === 'med' ? 0.34 : 0.22;
    const p = 0.9 + Math.random() * 0.2;
    noise(0.022, { type: 'highpass', freq: 4800 * p, vol: v * 0.85 });                  // SNAP: transient "chát" cực ngắn ngay đầu
    noise(sev === 'crit' ? 0.12 : 0.08, { type: 'highpass', freq: 1700 * p, vol: v });  // CRACK chính
    tone((sev === 'crit' ? 150 : 200) * p, sev === 'crit' ? 0.22 : 0.13, 'sine', v * 0.9, 60 * p);  // THUMP thân thịt
    if (sev === 'crit') { tone(90 * p, 0.3, 'sine', 0.3, 40, 0.02); noise(0.1, { type: 'bandpass', freq: 420 * p, vol: 0.24, delay: 0.02 }); }
  },
  // perfect: chuỗi càng dài → cao độ càng leo (dopamine "perfect dồn"), trần ~+6 bậc
  perfect(chain = 1) {
    if (!ensure()) return;
    const step = Math.min(6, Math.max(0, chain - 1));
    const k = Math.pow(2, step / 12);                       // mỗi nấc +1 nửa cung
    tone(880 * k, 0.11, 'triangle', 0.24);
    tone(1320 * k, 0.17, 'triangle', 0.2, null, 0.06);
    if (chain >= 3) tone(1760 * k, 0.12, 'triangle', 0.14, null, 0.12);   // tầng phụ lấp lánh khi chuỗi cao
  },
  // flow step-up: blip ngắn cao độ leo theo nấc flow → "đang nóng dần"
  flowStep(level = 1) {
    if (!ensure()) return;
    const f = 520 + Math.min(8, level) * 70;
    tone(f, 0.07, 'square', 0.16, f * 1.5);
  },
  dodge() { if (!ensure()) return; noise(0.16, { type: 'bandpass', freq: 2600, slideTo: 700, vol: 0.18 }); tone(760, 0.12, 'sine', 0.1, 1500); },
  block() { if (!ensure()) return; tone(180, 0.12, 'square', 0.2, 120); noise(0.06, { type: 'lowpass', freq: 500, vol: 0.2 }); },
  count() { if (!ensure()) return; tone(440, 0.12, 'square', 0.16); },
  go() { if (!ensure()) return; tone(660, 0.22, 'square', 0.22, 990); },
  charge() { if (!ensure()) return; tone(120, 0.5, 'sawtooth', 0.15, 640); noise(0.5, { type: 'bandpass', freq: 300, slideTo: 1600, vol: 0.09 }); },
  special() { if (!ensure()) return; this.charge(); tone(330, 0.25, 'square', 0.18, 660, 0.35); },
  ko() { if (!ensure()) return; tone(200, 0.5, 'sine', 0.42, 40); noise(0.4, { type: 'lowpass', freq: 800, vol: 0.3 }); tone(70, 0.6, 'sine', 0.3, 30, 0.05); },
  fatality() { if (!ensure()) return; tone(110, 0.8, 'sawtooth', 0.24, 55); tone(220, 0.8, 'sine', 0.13, 110); noise(0.6, { type: 'bandpass', freq: 200, slideTo: 1200, vol: 0.11 }); },
  win() { if (!ensure()) return; [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', 0.22, null, i * 0.09)); },
  lose() { if (!ensure()) return; [392, 330, 262].forEach((f, i) => tone(f, 0.26, 'sine', 0.2, null, i * 0.12)); },
  // tiếng đám đông "ồ/à" — noise swell (lên rồi tắt) + vài "giọng" sawtooth khi roar lớn
  crowd(big = false) {
    if (!ensure() || muted) return;
    const t = T(), dur = big ? 0.8 : 0.5, v = big ? 0.24 : 0.13;
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(dur + 0.05);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.7;
    f.frequency.setValueAtTime(450, t); f.frequency.linearRampToValueAtTime(1100, t + dur * 0.5);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + dur * 0.32);   // swell lên (đám đông ồ lên)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);     // rồi lắng xuống
    src.connect(f).connect(g).connect(master); src.start(t); src.stop(t + dur + 0.05);
    if (big) { tone(180, 0.55, 'sawtooth', 0.045, 250, 0.04); tone(245, 0.55, 'sawtooth', 0.035, 330, 0.07); }
  },
  // ----- ĐÁM ĐÔNG STADIUM (nền liên tục + reo + gào + ồ hụt hẫng) -----
  // nền ồn ào CHẠY SUỐT trận: nhiễu lọc trầm (loop), 2 lớp lowpass ấm, mức = "độ nóng" trận.
  // level 0..1 → càng cao càng rần rần. Gọi lại để chỉnh mức (ramp mượt). Fail-safe khi tắt tiếng.
  crowdAmbient(level = 0.4) {
    if (!ensure()) return;
    if (muted) { if (this._bedGain) try { this._bedGain.gain.value = 0; } catch (_) {} return; }
    const t = T();
    if (!this._bed) {
      try {
        // buffer dài (4s) → loop ít lộ chu kỳ "máy móc", seam êm hơn
        const src = ctx.createBufferSource(); src.buffer = noiseBuffer(4.0); src.loop = true;
        // CHỈ lowpass, KHÔNG bandpass: bandpass 950Hz Q0.5 cho nhiễu băng-hẹp = tiếng "xè xè" rè
        // (đây chính là nguồn hiss của battle, KHÔNG phải nhạc). Thay bằng 2 lớp lowpass:
        //   body  — rì rầm trầm ấm như khán đài xa
        //   pres  — chút hiện diện mid, khẽ hơn → có "người" mà không chói
        const body = ctx.createBiquadFilter(); body.type = 'lowpass'; body.frequency.value = 420; body.Q.value = 0.3;
        const pres = ctx.createBiquadFilter(); pres.type = 'lowpass'; pres.frequency.value = 900; pres.Q.value = 0.3;
        const presG = ctx.createGain(); presG.gain.value = 0.45;
        const g = ctx.createGain(); g.gain.value = 0;
        src.connect(body).connect(g);
        src.connect(pres).connect(presG).connect(g);
        g.connect(master);
        src.start(t);
        // LFO chậm cho nền "thở" (đám đông rì rầm dâng/lặng) — quanh 420Hz, vẫn ấm, không đẩy lên dải hiss
        const lfo = ctx.createOscillator(); lfo.frequency.value = 0.16;
        const lg = ctx.createGain(); lg.gain.value = 120; lfo.connect(lg).connect(body.frequency); lfo.start(t);
        this._bed = src; this._bedGain = g;
      } catch (_) { this._bed = null; return; }
    }
    const target = 0.02 + clamp01(level) * 0.12;
    try { this._bedGain.gain.cancelScheduledValues(t); this._bedGain.gain.setTargetAtTime(target, t, 0.5); } catch (_) {}
  },
  crowdAmbientStop() {
    if (!this._bedGain || !ctx) return;
    try { this._bedGain.gain.cancelScheduledValues(T()); this._bedGain.gain.setTargetAtTime(0.0001, T(), 0.4); } catch (_) {}
  },
  // "ồ..." hụt hẫng khi né/hụt — nhiễu quét tần số XUỐNG + trầm nhẹ
  crowdOoh() {
    if (!ensure() || muted) return;
    noise(0.5, { type: 'lowpass', freq: 1100, slideTo: 360, q: 0.6, vol: 0.12 });
    tone(300, 0.45, 'sine', 0.05, 180, 0.02);
  },
  // GÀO LỚN khi crit / KO / fatality — swell mạnh + chùm "giọng" sawtooth + huýt sáo (big)
  crowdRoar(big = false) {
    if (!ensure() || muted) return;
    this.crowd(true);                                    // lớp "ồ" swell có sẵn làm nền
    const v = big ? 0.16 : 0.10;
    [150, 200, 255, 330].forEach((f, i) => tone(f, big ? 0.7 : 0.5, 'sawtooth', v * (1 - i * 0.12), f * 1.18, 0.02 + i * 0.03));
    if (big) for (let i = 0; i < 3; i++) tone(1800 + i * 400, 0.5, 'triangle', 0.06, 2600 + i * 300, 0.1 + i * 0.12);
  },
  coin() { if (!ensure()) return; tone(988, 0.06, 'square', 0.12); tone(1319, 0.1, 'square', 0.12, null, 0.05); },
  ui() { if (!ensure()) return; tone(330, 0.05, 'square', 0.09); },

  // ----- LOOTBOX: đập hộp (lên dây cót → NỔ → lộ từng món) -----
  // wind/charge: rì rầm trầm trượt lên cao theo tiến trình p∈[0,1] → cảm giác "nạp lực, sắp nổ".
  chestWind(p = 0) {
    if (!ensure()) return;
    const f = 90 + p * 380;
    tone(f, 0.12, 'sawtooth', 0.10 + p * 0.07, f * 1.18);
    noise(0.1, { type: 'bandpass', freq: 300 + p * 900, q: 0.6, vol: 0.04 + p * 0.06 });
  },
  // nổ hộp: bùm trầm + xoẹt sáng; tier (0..4) càng cao → thêm hợp âm rộn (epic+).
  chestBurst(tier = 0) {
    if (!ensure()) return;
    tone(180, 0.5, 'sine', 0.42, 40);
    noise(0.5, { type: 'bandpass', freq: 400, slideTo: 2400, vol: 0.2 });
    tone(70, 0.6, 'sine', 0.3, 30, 0.04);
    if (tier >= 3) [659, 880, 1175].forEach((f, i) => tone(f, 0.32, 'triangle', 0.18, null, 0.1 + i * 0.06));
  },
  // lộ 1 món: ngân cao độ theo bậc rarity (common→legendary = 0..4) → hiếm hơn = cao & lấp lánh hơn.
  itemReveal(tier = 0) {
    if (!ensure()) return;
    const base = 523 * Math.pow(2, (tier / 12) * 4);
    tone(base, 0.1, 'triangle', 0.2);
    tone(base * 1.5, 0.16, 'triangle', 0.16, null, 0.05);
    if (tier >= 3) tone(base * 2, 0.2, 'triangle', 0.12, null, 0.1);
  },
  // jackpot huyền thoại: fanfare leo thang + trầm nền.
  jackpot() {
    if (!ensure()) return;
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, 'triangle', 0.22, null, i * 0.08));
    tone(131, 0.9, 'sawtooth', 0.12, 65, 0.05);
  },

  // ----- feedback khi CHẠM nút: blip UI + rung haptic (kind đổi cao độ + độ rung) -----
  tap(kind = 'tap') {
    if (ensure() && !muted) {
      switch (kind) {
        case 'primary': tone(440, 0.05, 'square', 0.12); tone(660, 0.05, 'square', 0.07, null, 0.03); break;
        case 'select':  tone(523, 0.05, 'triangle', 0.1); tone(784, 0.06, 'triangle', 0.07, null, 0.04); break;
        case 'reward':  this.coin(); break;
        case 'back':    tone(300, 0.06, 'square', 0.09, 200); break;
        case 'toggle':  tone(392, 0.04, 'square', 0.08); break;
        default:        tone(330, 0.05, 'square', 0.09);   // tap thường (= ui())
      }
    }
    this.vibrate(HAPTIC[kind] || HAPTIC.tap);
  },

  // delegated: 1 listener bắt MỌI phần tử bấm được (button/link/role + div bind onclick + cursor:pointer)
  bindTaps() {
    if (tapsBound || typeof document === 'undefined') return;
    tapsBound = true;
    document.addEventListener('pointerdown', (e) => {
      if (e.button && e.button !== 0) return;            // chỉ chuột trái / chạm
      const el = findClickable(e.target);
      if (!el || isDisabled(el)) return;
      this.tap(kindOf(el));
    }, { capture: true, passive: true });
  },

  // tap tiếng game ra 1 MediaStream để GHÉP vào clip kết liễu (recorder.js).
  // Tách 1 nhánh từ master (giữ destination bình thường) → clip có "tiếng CHÁT" + đám đông.
  // muted → trả null (clip video câm, đúng ý người đang tắt tiếng). Fail-safe: lỗi → null.
  captureStream() {
    if (!ensure() || muted) return null;
    try {
      if (!this._dest) { this._dest = ctx.createMediaStreamDestination(); master.connect(this._dest); }
      return this._dest.stream;
    } catch (_) { return null; }
  },
};

// Cầu nối cho music.js: trả AudioContext + master gain dùng CHUNG (nhạc nền đi qua master
// → nghe được, theo âm lượng tổng, VÀ được ghi vào clip kết liễu). `muted` là getter sống
// (phản ánh trạng thái tắt tiếng tức thì). Không hỗ trợ audio → null → music.js no-op.
let _bus = null;
export function audioBus() {
  if (!ensure()) return null;
  if (!_bus) _bus = { ctx, master, get muted() { return muted; } };
  return _bus;
}
