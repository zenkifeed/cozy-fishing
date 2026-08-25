// ads.js — TẦNG QUẢNG CÁO (AppLovin MAX). 2 đường chạy chung 1 API:
//   • NATIVE (iOS/Android): plugin CHÍNH CHỦ `cordova-plugin-applovin-max` — clobbers global `window.applovin`.
//     API positional + sự kiện DOM trên `window` (OnInterstitialHiddenEvent, OnRewardedAdReceivedRewardEvent…).
//   • WEB (prototype trình duyệt): quảng cáo MÔ PHỎNG (overlay) → vòng lặp thưởng vẫn test được,
//     gameplay KHÔNG bao giờ bị chặn dù không có SDK (fail-safe như assets.js).
//
// THUẦN tầng QC: KHÔNG cộng tài nguyên ở đây (caller/Meta lo) — chỉ trả "đã xem xong / có thưởng".
// Tần suất interstitial + trần rewarded/ngày lưu ở localStorage riêng (ads_state) → không đụng save game.
import { MAX, AD_POLICY, adUnit, isNative, platform } from './monetize.js';
import { Track } from './track.js';   // TRACKING: bắn ad_impression/ad_show/ad_complete + af_ad_complete

const ADS_KEY = 'slapstick_ads_v1';
const now = () => Date.now();
const dayKey = () => new Date().toDateString();
const BANNER_POS = 'bottom_center';   // AdViewPosition.BOTTOM_CENTER của plugin

// Thiết bị TEST: điền IDFA/GAID của máy dev (lấy từ log AppLovin lúc init hoặc Mediation Debugger) để
// ÉP test ad — hiện QC ngay cả khi ad unit chưa "live"/chưa có fill. ĐỂ RỖNG cho bản phát hành.
const TEST_DEVICE_IDS = [];

export const Ads = {
  ready: false,          // SDK đã init xong?
  removeAds: false,      // mua "Gỡ QC" → tắt banner + interstitial (rewarded vẫn xem được)
  _av: null,             // bridge AppLovin MAX native (window.applovin) — null nếu web
  _bannerCreated: false,
  _bannerUp: false,
  _lastRewardedAt: 0,
  _st: null,             // state tần suất (matchesSinceAd, lastInterAt, daily caps)

  // bridge native: plugin clobbers `window.applovin`. Chỉ dùng khi chạy app native.
  _bridge() { try { return (typeof window !== 'undefined' && window.applovin) || null; } catch { return null; } },

  // ---------- STATE tần suất (bền qua reload) ----------
  _load() {
    try { this._st = JSON.parse(localStorage.getItem(ADS_KEY)) || {}; } catch { this._st = {}; }
    if (this._st.day !== dayKey()) { this._st.day = dayKey(); this._st.daily = {}; }   // reset trần/ngày
    this._st.daily = this._st.daily || {};
    this._st.matchesSinceAd = this._st.matchesSinceAd || 0;
    this._st.lastInterAt = this._st.lastInterAt || 0;
  },
  _save() { try { localStorage.setItem(ADS_KEY, JSON.stringify(this._st)); } catch {} },
  _ensure() { if (!this._st) this._load(); },
  // số lần đã dùng 1 placement rewarded hôm nay
  dailyUsed(id) { this._ensure(); return (this._st && this._st.daily[id]) || 0; },
  _bumpDaily(id) { this._st.daily[id] = this.dailyUsed(id) + 1; this._save(); },
  // còn lượt rewarded hôm nay cho 1 placement có trần perDay? (placement không trần → luôn true)
  rewardedLeft(id, perDay) { return perDay == null ? Infinity : Math.max(0, perDay - this.dailyUsed(id)); },

  // ---------- INIT ----------
  // ⚠️ TIMING: plugin Cordova clobber `window.applovin` CHỈ SAU sự kiện `deviceready`. Nhưng boot()
  // gọi init() từ `DOMContentLoaded` — chạy TRƯỚC deviceready → đọc bridge ngay sẽ ra null, code
  // tưởng đang chạy web → KHÔNG bao giờ vào nhánh QC thật trên device. Vì vậy native phải ĐỢI
  // bridge sẵn sàng (deviceready) rồi mới init. Đây là lý do "đã gắn MAX đủ mà vẫn không thấy ads".
  async init(opts = {}) {
    this._load();
    this.removeAds = !!opts.removeAds;
    this._av = isNative() ? (this._bridge() || await this._waitBridge()) : null;
    if (this._av && typeof this._av.initialize === 'function') {
      try {
        this._diag();                                                          // log mọi load/display-failed (vì sao không có fill)
        this._checkUnits();                                                     // cảnh báo nếu ad unit id sai dạng (hay gặp: chép thiếu ký tự)
        if (this._av.setVerboseLogging) this._av.setVerboseLogging(true);      // log chi tiết SDK trên device (tắt khi phát hành)
        if (TEST_DEVICE_IDS.length && this._av.setTestDeviceAdvertisingIds)
          this._av.setTestDeviceAdvertisingIds(TEST_DEVICE_IDS);              // ép test ad cho máy dev (không cần fill thật)
        const cfg = await new Promise((res) => { this._av.initialize(MAX.sdkKey, (c) => res(c || {})); setTimeout(() => res(null), 8000); });
        this.ready = true;
        console.info('[ads] AppLovin MAX init OK ·', platform(), '· units', MAX.adUnits[platform()] || MAX.adUnits.ios,
          cfg ? '' : '(callback timeout — kiểm tra SDK key / mạng / mediation)');
        if (this._av.setMuted) this._av.setMuted(true);   // không cho QC tự phát tiếng đè game
        this._preload('interstitial');
        this._preload('rewarded');
      } catch (e) { console.warn('[ads] native init lỗi, dùng web fallback:', e); this.ready = false; }
    } else {
      this.ready = false;   // web prototype → mô phỏng
      if (platform() !== 'web') console.info('[ads] plugin AppLovin MAX chưa sẵn (window.applovin trống sau deviceready) — chạy chế độ mô phỏng.');
    }
    return this.ready;
  },

  // Đợi cordova clobber `window.applovin` (gắn ở sự kiện `deviceready`). Vừa nghe deviceready vừa
  // poll (phòng khi deviceready đã bắn trước khi ta lắng nghe). Có timeout để không treo nếu thiếu plugin.
  _waitBridge(timeoutMs = 8000) {
    return new Promise((resolve) => {
      if (this._bridge()) return resolve(this._bridge());
      let done = false;
      const finish = () => {
        if (done) return; done = true;
        clearInterval(poll); try { document.removeEventListener('deviceready', finish); } catch {}
        resolve(this._bridge());
      };
      try { document.addEventListener('deviceready', finish, { once: true }); } catch {}
      const poll = setInterval(() => { if (this._bridge()) finish(); }, 100);
      setTimeout(finish, timeoutMs);
    });
  },

  // Gắn log cho các sự kiện THẤT BẠI → trên device (Safari Web Inspector / Xcode) thấy ngay vì sao
  // QC không hiện (no fill, ad unit sai, chưa cấu hình mediation…). Chỉ gắn 1 lần.
  _diag() {
    if (this._diagOn) return; this._diagOn = true;
    const log = (tag) => (e) => {
      const d = (e && e.detail) || e || {};
      console.warn(`[ads] ${tag}`, d.code != null ? `code=${d.code}` : '', d.message || d.adUnitId || '');
    };
    [['interstitial LOAD-FAILED',    'OnInterstitialLoadFailedEvent'],
     ['interstitial DISPLAY-FAILED', 'OnInterstitialAdFailedToDisplayEvent'],
     ['rewarded LOAD-FAILED',        'OnRewardedAdLoadFailedEvent'],
     ['rewarded DISPLAY-FAILED',     'OnRewardedAdFailedToDisplayEvent']]
      .forEach(([tag, ev]) => { try { window.addEventListener(ev, log(tag)); } catch {} });
  },

  // Cảnh báo nếu ad unit id KHÔNG đúng dạng 16 hex (hay gặp: chép sai/thiếu ký tự khi đọc từ dashboard).
  // ad unit sai → SDK không load được → QC không bao giờ hiện.
  _checkUnits() {
    const set = MAX.adUnits[platform()] || MAX.adUnits.ios;
    Object.entries(set).forEach(([k, v]) => {
      if (!/^[0-9a-f]{16}$/i.test(v || ''))
        console.warn(`[ads] ⚠️ ad unit "${k}" = "${v}" KHÔNG đúng dạng 16 hex — đối chiếu lại AppLovin dashboard (ad sẽ không load).`);
    });
  },

  // Mở Mediation Debugger của AppLovin để kiểm tra tích hợp/SDK/ad unit NGAY TRÊN device.
  // Dùng (qua Safari Web Inspector): window.__SS.ads.mediationDebugger()
  mediationDebugger() {
    try { this._av && this._av.showMediationDebugger && this._av.showMediationDebugger(); }
    catch (e) { console.warn('[ads] mediationDebugger:', e); }
  },
  setRemoveAds(v) { this.removeAds = !!v; if (this.removeAds) this.bannerHide(); },

  // nạp trước (native) — gọi lại sau mỗi lần hiển thị để luôn có sẵn ad kế tiếp
  _preload(kind) {
    const a = this._av; if (!a) return;
    try {
      if (kind === 'interstitial' && a.loadInterstitial) a.loadInterstitial(adUnit('interstitial'));
      if (kind === 'rewarded' && a.loadRewardedAd) a.loadRewardedAd(adUnit('rewarded'));
    } catch {}
  },

  // TRACKING: tham số chung cho 1 quảng cáo. ad_format chuẩn: banner | interstitial | video_rewarded.
  _adInfo(kind, placement) {
    const fmt = kind === 'rewarded' ? 'video_rewarded' : kind;
    return { format: fmt, network: 'Applovin', platform: 'Max', adUnitId: adUnit(kind), placement };
  },

  // ================= BANNER =================
  // Chỉ gọi TRONG TRẬN (battle, từ trận thứ 5). Mua Gỡ QC → no-op. Native: tạo + show; web: dải mô phỏng đáy khung.
  async bannerShow() {
    if (this.removeAds) return;
    const a = this._av;
    if (a && this.ready) {
      const id = adUnit('banner');
      try {
        if (!this._bannerCreated) { a.createBanner(id, BANNER_POS); this._bannerCreated = true; }
        a.showBanner(id); this._bannerUp = true;
        Track.adImpression(this._adInfo('banner', 'battle'));   // banner hiển thị trong trận
        Track.adShow({ format: 'banner', placement: 'battle' });
        return;
      } catch (e) { console.warn('[ads] banner native lỗi:', e); }
    }
    this._webBanner(true);   // fallback
  },
  async bannerHide() {
    const a = this._av;
    if (a && this._bannerCreated) { try { a.hideBanner(adUnit('banner')); } catch {} }
    this._bannerUp = false;
    this._webBanner(false);
  },

  // ================= INTERSTITIAL =================
  // Gọi sau "điểm nghỉ" (rời màn kết quả). Tôn trọng trần tần suất + ân hạn tân thủ.
  canInterstitial(matchesPlayed = 99) {
    if (this.removeAds) return false;
    this._ensure();
    const pol = AD_POLICY.interstitial;
    if (matchesPlayed < pol.graceMatches) return false;
    if (this._st.matchesSinceAd < pol.minMatchGap) return false;
    if ((now() - this._st.lastInterAt) < pol.minSecondsGap * 1000) return false;
    if ((now() - this._lastRewardedAt) < pol.afterRewardedCooldownSec * 1000) return false;
    return true;
  },
  // đếm 1 trận đã kết thúc (nuôi minMatchGap). Gọi mỗi lần finishMatch ranked/casual.
  noteMatchEnded() { this._ensure(); this._st.matchesSinceAd = (this._st.matchesSinceAd || 0) + 1; this._save(); },
  // chen interstitial NẾU đủ điều kiện; trả true nếu đã hiện. matchesPlayed cho ân hạn.
  async maybeInterstitial(matchesPlayed = 99) {
    if (!this.canInterstitial(matchesPlayed)) return false;
    const shown = await this._showInterstitial();
    if (shown) { this._st.matchesSinceAd = 0; this._st.lastInterAt = now(); this._save(); }
    return shown;
  },
  async _showInterstitial() {
    const a = this._av;
    if (a && this.ready) {
      const id = adUnit('interstitial');
      if (a.isInterstitialReady && !a.isInterstitialReady(id)) { this._preload('interstitial'); return false; }
      try {
        const info = this._adInfo('interstitial', 'post_match');
        Track.adImpression(info);
        await this._await('interstitial', () => a.showInterstitial(id));
        Track.adComplete(info);   // interstitial đóng (end_type chỉ áp dụng cho rewarded)
        Track.afAdComplete({ adsType: 'interstitial_ads', adsNetwork: 'applovin', adLocation: 'post_match' });
        this._preload('interstitial');
        return true;
      } catch (e) { console.warn('[ads] inter native lỗi:', e); return false; }
    }
    await this._webAd({ rewarded: false, secs: 3, title: 'Quảng cáo' });
    return true;
  },

  // ================= REWARDED =================
  // Trả Promise<boolean>: true nếu người chơi xem hết & NHẬN thưởng. placementId + perDay để áp trần.
  async rewarded(placementId, perDay = null) {
    this._rwReason = '';
    if (perDay != null && this.rewardedLeft(placementId, perDay) <= 0) { this._rwReason = 'capped'; return false; }
    let earned = false;
    const a = this._av;
    if (a && this.ready) {
      const id = adUnit('rewarded');
      // chưa sẵn sàng → nạp & ĐỢI tối đa ~6s (vd vừa mở app, hoặc vừa xem xong lần trước chưa nạp lại kịp).
      if (a.isRewardedAdReady && !a.isRewardedAdReady(id)) {
        const ok = await this._ensureLoaded('rewarded', id, 6000);
        if (!ok) { this._rwReason = 'not_ready'; return false; }   // no-fill / ad unit sai / chưa cấu hình mediation
      }
      try {
        const info = this._adInfo('rewarded', placementId);
        Track.adImpression(info);
        earned = await this._await('rewarded', () => a.showRewardedAd(id, placementId));
        Track.adComplete({ ...info, endType: earned ? 'done' : 'quit' });   // done = xem hết & nhận thưởng; quit = tắt giữa chừng
        if (earned) Track.afAdComplete({ adsType: 'reward_ads', adsNetwork: 'applovin', adLocation: placementId });
        this._rwReason = earned ? 'earned' : 'dismissed';
        this._preload('rewarded');
      } catch (e) { console.warn('[ads] rewarded native lỗi:', e); earned = false; this._rwReason = 'error'; }
    } else {
      earned = await this._webAd({ rewarded: true, secs: 4, title: 'Quảng cáo thưởng' });
      this._rwReason = earned ? 'earned' : 'dismissed';
    }
    if (earned) { this._lastRewardedAt = now(); if (perDay != null) this._bumpDaily(placementId); }
    return earned;
  },

  // Thông điệp toast theo LÝ DO thất bại gần nhất của rewarded() — để người chơi (và dev) hiểu đúng:
  //   not_ready = QC chưa load (no-fill / ad unit sai / chưa cấu hình) · dismissed = đóng trước khi hết.
  rewardMsg() {
    switch (this._rwReason) {
      case 'not_ready': return '📺 Quảng cáo chưa sẵn sàng — thử lại sau giây lát.';
      case 'capped':    return 'Hết lượt quảng cáo hôm nay.';
      case 'error':     return 'Không tải được quảng cáo. Thử lại sau.';
      default:          return 'Chưa xem xong quảng cáo.';
    }
  },

  // Nạp (nếu chưa) rồi ĐỢI ad sẵn sàng tối đa waitMs — bắt OnXxxLoaded / OnXxxLoadFailed. true nếu ready.
  _ensureLoaded(kind, id, waitMs = 6000) {
    const a = this._av; if (!a) return Promise.resolve(false);
    const isReady = kind === 'rewarded' ? a.isRewardedAdReady : a.isInterstitialReady;
    if (isReady && isReady.call(a, id)) return Promise.resolve(true);
    this._preload(kind);   // kích hoạt load
    return new Promise((resolve) => {
      let done = false;
      const okEv   = kind === 'rewarded' ? 'OnRewardedAdLoadedEvent'     : 'OnInterstitialLoadedEvent';
      const failEv = kind === 'rewarded' ? 'OnRewardedAdLoadFailedEvent' : 'OnInterstitialLoadFailedEvent';
      const finish = (v) => {
        if (done) return; done = true; clearTimeout(to);
        try { window.removeEventListener(okEv, onOk); window.removeEventListener(failEv, onFail); } catch {}
        resolve(v);
      };
      const onOk = () => finish(true);
      const onFail = () => finish(false);
      window.addEventListener(okEv, onOk); window.addEventListener(failEv, onFail);
      const to = setTimeout(() => finish(!!(isReady && isReady.call(a, id))), waitMs);
    });
  },

  // ---------- cầu nối sự kiện native (DOM event trên window) → Promise ----------
  // interstitial: resolve true khi HiddenEvent. rewarded: resolve theo "đã nhận thưởng" lúc HiddenEvent.
  // failed-to-display / load-failed → resolve false. Có timeout an toàn nếu SDK không bắn event.
  _await(kind, trigger) {
    return new Promise((resolve) => {
      let done = false, rewardFlag = false, to = null;
      const names = kind === 'rewarded'
        ? { reward: 'OnRewardedAdReceivedRewardEvent', hide: 'OnRewardedAdHiddenEvent',
            fail: ['OnRewardedAdFailedToDisplayEvent', 'OnRewardedAdLoadFailedEvent'] }
        : { reward: null, hide: 'OnInterstitialHiddenEvent',
            fail: ['OnInterstitialAdFailedToDisplayEvent', 'OnInterstitialLoadFailedEvent'] };
      const all = [names.hide, ...names.fail].concat(names.reward ? [names.reward] : []);
      const onReward = () => { rewardFlag = true; };
      const onHide = () => finish(kind === 'rewarded' ? rewardFlag : true);
      const onFail = () => finish(false);
      const map = {};
      const finish = (val) => {
        if (done) return; done = true; if (to) clearTimeout(to);
        all.forEach(n => { try { window.removeEventListener(n, map[n]); } catch {} });
        resolve(val);
      };
      if (names.reward) { map[names.reward] = onReward; window.addEventListener(names.reward, onReward); }
      map[names.hide] = onHide; window.addEventListener(names.hide, onHide);
      names.fail.forEach(n => { map[n] = onFail; window.addEventListener(n, onFail); });
      try { trigger(); } catch { finish(false); }
      to = setTimeout(() => finish(kind === 'rewarded' ? rewardFlag : true), 60000);
    });
  },

  // ================= WEB FALLBACK (mô phỏng) =================
  // Overlay tối + đếm ngược; interstitial đóng được khi hết giờ; rewarded resolve true khi xem hết.
  _webAd({ rewarded, secs, title }) {
    return new Promise((resolve) => {
      const ov = document.createElement('div');
      ov.className = 'ad-sim';
      ov.innerHTML = `
        <div class="ad-sim-card">
          <div class="ad-sim-tag">${rewarded ? '🎁 ' : ''}${title} · MÔ PHỎNG</div>
          <div class="ad-sim-art">📺</div>
          <div class="ad-sim-brand">AppLovin MAX</div>
          <div class="ad-sim-sub">${rewarded ? 'Xem hết để nhận thưởng' : 'Quảng cáo sẽ tự đóng'}</div>
          <button class="ad-sim-x" disabled>Đóng <span class="ad-sim-cd">${secs}</span></button>
        </div>`;
      document.body.appendChild(ov);
      requestAnimationFrame(() => ov.classList.add('show'));
      let left = secs;
      const btn = ov.querySelector('.ad-sim-x'), cd = ov.querySelector('.ad-sim-cd');
      const close = (val) => { ov.classList.remove('show'); setTimeout(() => ov.remove(), 200); resolve(val); };
      const t = setInterval(() => {
        left--; if (cd) cd.textContent = Math.max(0, left);
        if (left <= 0) {
          clearInterval(t);
          btn.disabled = false; btn.innerHTML = rewarded ? '🎁 NHẬN THƯỞNG' : 'Đóng ✕';
          btn.classList.add('ready');
          if (!rewarded) setTimeout(() => { if (document.body.contains(ov)) close(true); }, 600);
        }
      }, 1000);
      btn.onclick = () => { if (!btn.disabled) { clearInterval(t); close(true); } };
    });
  },
  // dải banner mô phỏng dưới khung (chỉ web). Ở native, banner thật do SDK vẽ ngoài webview.
  _webBanner(show) {
    let b = document.getElementById('ad-banner-sim');
    if (show) {
      if (!b) {
        b = document.createElement('div'); b.id = 'ad-banner-sim';
        b.innerHTML = `<span class="abs-ic">📺</span><span class="abs-tx">Quảng cáo · AppLovin MAX <i>(mô phỏng)</i></span>`;
        const app = document.getElementById('app') || document.body; app.appendChild(b);
      }
      b.classList.add('show');
    } else if (b) b.classList.remove('show');
  },
};
