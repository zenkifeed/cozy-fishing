// music.js — NHẠC NỀN (BGM) tổng hợp runtime, KHÔNG file asset (giống sound.js).
// 4 track theo bối cảnh, đa phong cách, hợp theme "đấu tát hài hước trên sàn":
//   menu     — "Đại Hí Viện": oom-pah vui nhộn kiểu rạp xiếc/vaudeville (mọi màn ngoài trận)
//   battle   — "Vả Tốc Chiến": minor dồn dập, bass 8th + arp châm chích (ranked/casual…)
//   boss     — "Hạng Nặng": chậm, nặng, hợp âm power u ám (Trùm Vả / Clan War)
//   survival — "Sóng Bất Tận": galloping 150bpm căng dần (Vả Sống Còn)
//
// Kiến trúc: dùng CHUNG AudioContext/master của sound.js qua audioBus() → nhạc đi qua master
// nên (1) theo nút tắt-tiếng tổng, (2) được ghi vào clip kết liễu (recorder tap master).
// Scheduler kiểu "look-ahead" (setInterval bám ctx.currentTime) → KHÔNG lệ thuộc rAF
// (rAF bị bóp khi tab nền). Fail-safe tuyệt đối: không audio / muted → im, không bao giờ throw.

import { audioBus } from './sound.js';

const LOOKAHEAD = 0.12;   // lên lịch trước 120ms (sample-accurate, không giật)
const TICK = 25;          // wall-clock ms giữa các lần lên lịch
const FADE = 0.14;        // hằng số mượt cho ramp âm lượng (crossfade/duck/mute)

let bus = null;                 // { ctx, master, muted }
let musicGain = null, musicLP = null;   // bus nhạc: gain tổng → lowpass êm tai → master
let echo = null, echoSend = null;       // delay (tiếng vọng) cho bè lead
let timer = null;
let enabled = true;             // bật/tắt RIÊNG nhạc nền (độc lập với tắt-tiếng tổng)
let cur = null, track = null;   // tên + def track đang phát
let baseVol = 0.5;              // âm lượng nền của track hiện tại
let stepCount = 0;              // bộ đếm bước 16th tuyệt đối
let nextTime = 0;               // ctx-time của bước kế tiếp
let resync = true;              // cần đồng bộ lại nextTime (lần đầu / sau khi ctx resume)
let duckUntil = 0, duckTo = 1;  // né nhạc tạm thời (lúc KO/đòn kết liễu)
let swapTO = null;              // timeout đổi track (fade-dip)

try { enabled = localStorage.getItem('ss_music') !== '0'; } catch (_) {}

const f = (m) => 440 * Math.pow(2, (m - 69) / 12);   // MIDI note → tần số

// ----- buffer nhiễu trắng cho trống (cache theo ms) -----
const _nz = new Map();
function noise(dur) {
  const key = Math.round(dur * 1000);
  if (_nz.has(key)) return _nz.get(key);
  const ctx = bus.ctx, n = Math.max(1, Math.floor((ctx.sampleRate || 44100) * dur));
  const b = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  _nz.set(key, b); return b;
}

// ----- nhạc cụ: 1 note dao động có bao biên (attack/decay) + tuỳ chọn gửi vào echo -----
function note(midi, dur, { type = 'triangle', vol = 0.2, attack = 0.008, slideTo = null, when = 0, ech = false } = {}) {
  if (!musicGain || bus.muted) return;
  const ctx = bus.ctx, t = when;
  const o = ctx.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f(midi), t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(1, f(slideTo)), t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(musicGain);
  if (ech && echoSend) g.connect(echoSend);
  o.start(t); o.stop(t + dur + 0.03);
}

// ----- trống tổng hợp -----
function kick(t, vol = 0.5) {
  const ctx = bus.ctx;
  const o = ctx.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.11);
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
  o.connect(g).connect(musicGain); o.start(t); o.stop(t + 0.19);
}
function snare(t, vol = 0.3) {
  const ctx = bus.ctx;
  const s = ctx.createBufferSource(); s.buffer = noise(0.2);
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1500;
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
  s.connect(hp).connect(g).connect(musicGain); s.start(t); s.stop(t + 0.16);
  const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(190, t);
  const g2 = ctx.createGain(); g2.gain.setValueAtTime(vol * 0.45, t); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
  o.connect(g2).connect(musicGain); o.start(t); o.stop(t + 0.12);
}
function hat(t, vol = 0.1, open = false) {
  const ctx = bus.ctx, dur = open ? 0.13 : 0.04;
  const s = ctx.createBufferSource(); s.buffer = noise(dur + 0.02);
  // highpass đặt DƯỚI lowpass bus (6200) + Q thấp → "tss" êm, KHÔNG để lại dải nhiễu
  // cộng hưởng ~7kHz nghe "xè xè". Thêm lowpass ngọn cắt phần chói trên cùng.
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 5200; hp.Q.value = 0.4;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 9000; lp.Q.value = 0.4;
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(hp).connect(lp).connect(g).connect(musicGain); s.start(t); s.stop(t + dur + 0.02);
}
function tom(t, freq, vol = 0.3) {
  const ctx = bus.ctx;
  const o = ctx.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 0.6, t + 0.18);
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
  o.connect(g).connect(musicGain); o.start(t); o.stop(t + 0.22);
}
function crash(t, vol = 0.18) {
  const ctx = bus.ctx;
  const s = ctx.createBufferSource(); s.buffer = noise(0.5);
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 5000;
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
  s.connect(hp).connect(g).connect(musicGain); s.start(t); s.stop(t + 0.52);
}

const rnd = (n) => Math.floor(Math.random() * n);
const chance = (p) => Math.random() < p;

// ====================== TRACK ĐỊNH NGHĨA ======================
// Mỗi track: { bpm, vol, gen(step, t) } — gen lên lịch tất cả bè cho 1 bước 16th.
// prog = vòng hợp âm 4 ô nhịp; mel = thang nốt (pentatonic → an toàn, dễ nghe) để ngẫu hứng.

const TRACKS = {
  // --- MENU: oom-pah rạp xiếc vui nhộn (C trưởng) ---
  menu: {
    bpm: 118, vol: 0.42,
    prog: [
      { root: 36, tri: [60, 64, 67], mel: [72, 74, 76, 79, 81] }, // C
      { root: 33, tri: [57, 60, 64], mel: [69, 72, 74, 76, 79] }, // Am
      { root: 41, tri: [53, 57, 60], mel: [65, 67, 69, 72, 74] }, // F
      { root: 43, tri: [55, 59, 62], mel: [67, 69, 71, 74, 76] }, // G
    ],
    gen(step, t) {
      const bar = this.prog[Math.floor(step / 16) % 4], s = step % 16, beat = s % 4;
      // pad dán nền đầu ô nhịp (rất khẽ)
      if (s === 0) bar.tri.forEach(m => note(m - 12, 1.8, { type: 'sine', vol: 0.045, attack: 0.1, when: t }));
      // oom (bass trầm) trên phách 1 & 3
      if (s === 0 || s === 8) note(bar.root, 0.26, { type: 'triangle', vol: 0.32, when: t });
      // pah (hợp âm khẽ) trên phách 2 & 4 → nhịp oom-pah đặc trưng
      if (s === 4 || s === 12) bar.tri.forEach(m => note(m, 0.13, { type: 'triangle', vol: 0.075, when: t }));
      // giai điệu square nảy trên các nốt 8th, có quãng nghỉ + biến tấu
      if (s % 2 === 0 && chance(beat === 0 ? 0.92 : 0.55)) {
        const idx = beat === 0 ? 2 + rnd(3) : rnd(bar.mel.length);
        note(bar.mel[idx], s % 4 === 0 ? 0.17 : 0.12, { type: 'square', vol: 0.085, ech: true, when: t });
      }
      if (s === 0 || s === 8) kick(t, 0.38);
      if (s === 4 || s === 12) snare(t, 0.2);
      if (s % 2 === 0) hat(t, 0.055, s % 4 === 2);
    },
  },

  // --- BATTLE: minor dồn dập (Am–F–G–E), bass 8th + arp lead ---
  battle: {
    bpm: 142, vol: 0.44,
    prog: [
      { root: 45, tri: [57, 60, 64], mel: [69, 72, 74, 76, 79] }, // Am
      { root: 41, tri: [53, 57, 60], mel: [69, 72, 74, 77, 81] }, // F
      { root: 43, tri: [55, 59, 62], mel: [71, 74, 76, 79, 81] }, // G
      { root: 40, tri: [56, 59, 64], mel: [64, 68, 71, 76, 80] }, // E (hoà thanh → G#)
    ],
    gen(step, t) {
      const barIdx = Math.floor(step / 16) % 4, bar = this.prog[barIdx], s = step % 16;
      // bass 8th bơm liên tục (nhấn phách)
      if (s % 2 === 0) note(bar.root, 0.14, { type: 'triangle', vol: s % 4 === 0 ? 0.26 : 0.18, when: t });
      // stab hợp âm trên đảo phách (2,6,10,14) → châm chích
      // DÙNG triangle: 3 nốt square chồng nhau (triad) đập hài âm lẻ → tiếng "nhiễu sóng" rè
      if (s === 2 || s === 6 || s === 10 || s === 14) bar.tri.forEach(m => note(m, 0.1, { type: 'triangle', vol: 0.1, when: t }));
      // lead arp: 8th ở ô thường, RẢI 16th ở ô cuối (build) — đẩy cao trào
      // triangle thay square: arp dày + nốt chồng nốt ở ô fast tạo drone square buzz rất chói
      const fast = barIdx === 3;
      if ((fast || s % 2 === 0)) note(bar.mel[(s) % bar.mel.length], 0.1, { type: 'triangle', vol: 0.1, ech: false, when: t });
      // trống four-on-floor
      if (s % 4 === 0) kick(t, 0.46);
      if (s === 4 || s === 12) snare(t, 0.28);
      if (fast && s === 14) kick(t, 0.4);
      // hi-hat: groove 8th, ĐÓNG, khẽ — bỏ "xè xè" do noise dày đặc + open-hat mỗi đảo phách
      if (s % 2 === 0) hat(t, s % 4 === 0 ? 0.03 : 0.045, false);
      if (s === 7 || s === 15) hat(t, 0.05, true);   // 1 chấm open cuối nửa nhịp → vẫn có groove
    },
  },

  // --- BOSS: hạng nặng, chậm, u ám (Dm–Dm–Bb–C) ---
  boss: {
    bpm: 92, vol: 0.46,
    prog: [
      { root: 38, tri: [50, 53, 57], mel: [62, 65, 69, 72, 74] }, // Dm
      { root: 38, tri: [50, 53, 57], mel: [62, 65, 69, 72, 74] }, // Dm
      { root: 34, tri: [46, 50, 53], mel: [58, 62, 65, 70, 74] }, // Bb
      { root: 36, tri: [48, 52, 55], mel: [60, 64, 67, 72, 76] }, // C
    ],
    gen(step, t) {
      const barIdx = Math.floor(step / 16) % 4, bar = this.prog[barIdx], s = step % 16;
      // bass power (gốc + quãng 5 + quãng 8) ngân dài, sawtooth nặng
      if (s === 0 || s === 8) {
        note(bar.root, 1.0, { type: 'sawtooth', vol: 0.2, when: t });
        note(bar.root + 7, 1.0, { type: 'sawtooth', vol: 0.12, when: t });
        note(bar.root + 12, 1.0, { type: 'triangle', vol: 0.1, when: t });
      }
      // pad hợp âm u ám giữa ô nhịp
      if (s === 8) bar.tri.forEach(m => note(m, 0.9, { type: 'sine', vol: 0.06, attack: 0.06, when: t }));
      // lead thưa, cao, vọng — điểm nhấn đe doạ
      if ((s === 6 || s === 12) && chance(0.6)) note(bar.mel[2 + rnd(3)], 0.5, { type: 'square', vol: 0.07, ech: true, when: t });
      // trống nặng + fill tom ở ô cuối
      if (s === 0 || s === 8) kick(t, 0.55);
      if (s === 6) kick(t, 0.3);
      if (s === 8) snare(t, 0.3);
      if (barIdx === 3 && s >= 12) tom(t, [180, 150, 120, 100][s - 12] || 120, 0.32);
      if (step % 64 === 0) crash(t, 0.2);
      if (s % 4 === 2) hat(t, 0.06);
    },
  },

  // --- SURVIVAL: gallop 150bpm căng thẳng bất tận (Em–Em–C–D) ---
  survival: {
    bpm: 150, vol: 0.44,
    prog: [
      { root: 40, tri: [52, 55, 59], mel: [76, 79, 81, 83, 86] }, // Em
      { root: 40, tri: [52, 55, 59], mel: [76, 79, 81, 83, 86] }, // Em
      { root: 36, tri: [48, 52, 55], mel: [72, 76, 79, 81, 84] }, // C
      { root: 38, tri: [50, 54, 57], mel: [74, 78, 81, 83, 86] }, // D
    ],
    gen(step, t) {
      const barIdx = Math.floor(step / 16) % 4, bar = this.prog[barIdx], s = step % 16, b = s % 4;
      // bass gallop: dài–ngắn–ngắn mỗi phách
      if (b === 0) note(bar.root, 0.12, { type: 'triangle', vol: 0.24, when: t });
      else if (b === 2 || b === 3) note(bar.root, 0.06, { type: 'triangle', vol: 0.15, when: t });
      // stab hợp âm nửa nhịp
      if (s === 4 || s === 12) bar.tri.forEach(m => note(m, 0.1, { type: 'square', vol: 0.06, when: t }));
      // lead rải 16th ở ô C/D (cao trào), thưa ở ô Em
      if (barIdx >= 2 || s % 2 === 0) note(bar.mel[s % bar.mel.length], 0.09, { type: 'square', vol: 0.075, ech: true, when: t });
      // trống dồn
      if (s % 4 === 0) kick(t, 0.44);
      if (s === 4 || s === 12) snare(t, 0.26);
      hat(t, s % 2 === 0 ? 0.04 : 0.075, s % 4 === 2);
    },
  },
};

// ====================== ĐỒ THỊ AUDIO + SCHEDULER ======================
function buildGraph() {
  const ctx = bus.ctx, master = bus.master;
  musicGain = ctx.createGain(); musicGain.gain.value = 0.0001;
  musicLP = ctx.createBiquadFilter(); musicLP.type = 'lowpass'; musicLP.frequency.value = 6200; musicLP.Q.value = 0.4;
  musicGain.connect(musicLP).connect(master);
  // tiếng vọng (delay + hồi tiếp đã lọc tối) cho bè lead → "có không gian", đỡ khô
  echo = ctx.createDelay(1.0);
  const fb = ctx.createGain(); fb.gain.value = 0.3;
  const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 2400;
  echo.connect(tone).connect(fb).connect(echo);
  tone.connect(musicGain);
  echoSend = ctx.createGain(); echoSend.gain.value = 0.42; echoSend.connect(echo);
}

// âm lượng mong muốn ngay lúc này (tắt-tiếng/tắt-nhạc → ~0; có duck → giảm)
function targetVol() {
  if (!enabled || !cur || bus.muted) return 0.0001;
  let v = baseVol;
  if (bus.ctx.currentTime < duckUntil) v *= duckTo;
  return Math.max(0.0001, v);
}

function scheduler() {
  if (!bus || !musicGain) return;
  const ctx = bus.ctx;
  // ramp mượt âm lượng tổng → tự lo crossfade/duck/mute mà không cần xử lý riêng
  try { musicGain.gain.setTargetAtTime(targetVol(), ctx.currentTime, FADE); } catch (_) {}
  // không có track / ctx đang khoá (chưa có gesture) → chỉ giữ ramp, chưa rải nốt
  if (!cur || !track || ctx.state !== 'running') { resync = true; return; }
  if (resync) { nextTime = ctx.currentTime + 0.06; resync = false; }
  const s16 = (60 / track.bpm) / 4;
  // lên lịch mọi bước 16th rơi trong cửa sổ look-ahead
  while (nextTime < ctx.currentTime + LOOKAHEAD) {
    if (!bus.muted && enabled) { try { track.gen(stepCount, nextTime); } catch (_) {} }
    nextTime += s16; stepCount++;
  }
}

function startLoop() {
  if (timer || !bus) return;
  resync = true;
  timer = setInterval(scheduler, TICK);
}

export const Music = {
  // phát track theo tên; trùng track hiện tại → no-op; khác → fade-dip rồi đổi (crossfade nhẹ)
  play(name) {
    bus = bus || audioBus();
    if (!bus) return;                       // không hỗ trợ audio → im lặng
    if (!musicGain) buildGraph();
    if (!TRACKS[name]) name = 'menu';
    if (cur === name) { startLoop(); return; }
    const swap = () => {
      cur = name; track = TRACKS[name]; baseVol = track.vol != null ? track.vol : 0.45;
      stepCount = 0; resync = true;
      try { echo.delayTime.setValueAtTime((60 / track.bpm) * 0.75, bus.ctx.currentTime); } catch (_) {}
    };
    if (!cur) { swap(); startLoop(); return; }
    // đang phát track khác → ép âm lượng về ~0 nhanh, đổi ở điểm lặng rồi để nó tự lên lại
    duck(0.24, 0.0001);
    clearTimeout(swapTO);
    swapTO = setTimeout(swap, 190);
    startLoop();
  },

  // dừng hẳn (về 0, ngừng rải nốt). Scheduler vẫn sống để play() sau này lại lên — rẻ.
  stop() { cur = null; if (bus && musicGain) { try { musicGain.gain.setTargetAtTime(0.0001, bus.ctx.currentTime, FADE); } catch (_) {} } },

  // né nhạc tạm thời (giây, hệ số 0..1) — gọi lúc KO / đòn kết liễu để SFX nổi bật
  duck(sec = 1.2, amt = 0.25) { duck(sec, amt); },

  // chẩn đoán runtime (tiện tune/test qua __SS.music.state())
  state() {
    return { track: cur, enabled, hasBus: !!bus, hasGraph: !!musicGain,
      ctx: bus && bus.ctx ? bus.ctx.state : null, muted: bus ? bus.muted : null,
      gain: musicGain ? +musicGain.gain.value.toFixed(3) : null, step: stepCount,
      tracks: Object.keys(TRACKS) };
  },

  // bật/tắt RIÊNG nhạc nền (độc lập tắt-tiếng tổng); lưu localStorage
  get isOn() { return enabled; },
  toggle() {
    enabled = !enabled;
    try { localStorage.setItem('ss_music', enabled ? '1' : '0'); } catch (_) {}
    if (enabled) { bus = bus || audioBus(); if (bus) { if (!musicGain) buildGraph(); startLoop(); const c = bus.ctx; if (c.state === 'suspended') c.resume().catch(() => {}); } }
    return enabled;
  },
};

function duck(sec, amt) {
  if (!bus) return;
  duckUntil = bus.ctx.currentTime + sec; duckTo = amt;
}
