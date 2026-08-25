// track.js — TẦNG TRACKING TRUNG TÂM (1 CỬA cho mọi analytics event).
//
// Theo tracking plan (Google Sheet) — gồm: user_properties + product events (tutorial, stage,
// resource, feature_unlock, button_click, ad_*, iap_purchase, rookie_quest) + AppsFlyer events
// (af_first_open, af_ad_complete, af_purchase).
//
// KIẾN TRÚC SINK (fan-out): 1 event → gửi tới mọi đích có sẵn:
//   • AppsFlyer  — qua game/js/appsflyer.js (native; web → no-op). Đang HOẠT ĐỘNG.
//   • Firebase   — qua window.Capacitor.Plugins.FirebaseAnalytics NẾU plugin được thêm sau này
//                  (KHÔNG import → không phụ thuộc build; tự bật khi có plugin + GoogleService-Info.plist).
//   • Console    — log debug ở web/prototype để soi luồng (bật bằng Track.debug=true hoặc ?track=1).
//
// USER PROPERTIES: quản lý bền (localStorage) → is_iap_user/iap_count/is_iaa_user/iaa_count/active_day…
// và đẩy lên sink (Firebase setUserProperty · AppsFlyer setAdditionalData) mỗi khi đổi.
//
// AN TOÀN: mọi truy cập window/Capacitor/localStorage đều bọc try/catch → chạy được cả ở Node (test)
// lẫn web không-SDK mà KHÔNG bao giờ ném lỗi / chặn gameplay.
import { AppsFlyer } from './appsflyer.js';
import { isNative, platform } from './monetize.js';

const LS_KEY = 'slapstick_track_v1';
const DAY = 86400000;
const str = (v) => (v == null ? '' : String(v));
const nowDay = (installTs) => Math.max(1, Math.floor((Date.now() - installTs) / DAY) + 1);

export const Track = {
  debug: false,
  _up: null,            // user properties (bền qua localStorage)
  _userId: null,        // = Net.pid (token người chơi ổn định)
  _started: false,

  // ---------- STORAGE user properties ----------
  _load() {
    if (this._up) return this._up;
    let s = {};
    try { s = JSON.parse(localStorage.getItem(LS_KEY)) || {}; } catch {}
    if (!s.install_ts) s.install_ts = Date.now();      // mốc install (cho active_day)
    s.is_iap_user = s.is_iap_user || 0; s.iap_count = s.iap_count || 0;
    s.is_iaa_user = s.is_iaa_user || 0; s.iaa_count = s.iaa_count || 0;
    this._up = s; return s;
  },
  _save() { try { localStorage.setItem(LS_KEY, JSON.stringify(this._up)); } catch {} },

  // ---------- INIT ----------
  // gọi 1 lần ở boot (sau khi có Meta). userId có thể chưa sẵn (gắn sau qua setUserId).
  init({ userId, meta } = {}) {
    try { this.debug = /[?&]track=1/.test((typeof location !== 'undefined' && location.search) || ''); } catch {}
    const up = this._load();
    if (userId) this.setUserId(userId);
    if (meta) this.syncFromMeta(meta);
    // af_first_open: CHỈ 1 lần/đời máy (đánh dấu bền).
    if (!up.first_open_sent) {
      up.first_open_sent = 1; this._save();
      this.event('af_first_open', { player_id: str(this._userId) });
    }
    this._pushUserProps();
    return this;
  },

  // ---------- IDENTITY ----------
  setUserId(id) {
    if (!id || id === this._userId) return;
    this._userId = id;
    const up = this._load(); up.user_id = str(id); this._save();
    try { AppsFlyer.setUserId(id); } catch {}
    this._fbSetUserId(id);
    this._pushUserProps();
  },

  // ---------- USER PROPERTIES ----------
  // cập nhật các prop "ảnh chụp tài nguyên/tiến trình" từ Meta (gọi định kỳ: boot, sau trận, sau mua).
  syncFromMeta(meta) {
    if (!meta || !meta.s) return;
    const up = this._load();
    up.current_stage = str(meta.matchesPlayed ? meta.matchesPlayed() : (meta.s.wins + meta.s.losses));
    up.remain_gem = str(meta.s.gem | 0);
    up.remain_coin = str(meta.s.coin | 0);
    up.active_day = str(nowDay(up.install_ts));
    this._save();
    this._pushUserProps();
  },
  // merge thủ công + đẩy lên sink.
  setUserProps(patch = {}) {
    const up = this._load();
    for (const k of Object.keys(patch)) up[k] = str(patch[k]);
    this._save(); this._pushUserProps();
  },
  _pushUserProps() {
    const up = this._up || {}; if (!isNative()) return;
    // AppsFlyer: gắn additionalData (đính kèm mọi event sau đó). Chỉ gửi field chuỗi.
    try {
      const af = AppsFlyer._af;
      if (af && typeof af.setAdditionalData === 'function') af.setAdditionalData({ additionalData: this._strMap(up) });
    } catch {}
    // Firebase: setUserProperty từng key.
    const fb = this._fb();
    if (fb) for (const k of ['user_id','appflyer_id','current_stage','is_iap_user','iap_count','is_iaa_user','iaa_count','remain_gem','remain_coin','active_day'])
      if (up[k] != null) { try { fb.setUserProperty({ key: k, value: str(up[k]) }); } catch {} }
    // appflyer_id (lấy 1 lần khi có SDK) — async, không chặn.
    if (isNative() && !up.appflyer_id) this._fetchAppsflyerId();
  },
  _strMap(o) { const m = {}; for (const k of Object.keys(o)) if (k[0] !== '_' && k !== 'install_ts' && k !== 'first_open_sent') m[k] = str(o[k]); return m; },
  async _fetchAppsflyerId() {
    try {
      const af = AppsFlyer._af;
      if (af && typeof af.getAppsFlyerUID === 'function') {
        const r = await af.getAppsFlyerUID();
        const id = r && (r.uid || r.res || r);
        if (id) { this._load().appflyer_id = str(id); this._save(); }
      }
    } catch {}
  },

  // ---------- CORE EVENT (fan-out) ----------
  event(name, params = {}) {
    if (!name) return;
    const p = this._clean(params);
    // 1) AppsFlyer (native; web no-op)
    try { AppsFlyer.logEvent(name, p); } catch {}
    // 2) Firebase (nếu plugin có)
    const fb = this._fb();
    if (fb) { try { fb.logEvent({ name, params: p }); } catch {} }
    // 3) Console debug — chỉ ở browser web (soi luồng prototype) hoặc khi bật cờ; KHÔNG spam Node test.
    if (this.debug || (typeof window !== 'undefined' && !isNative())) { try { console.debug('[track]', name, p); } catch {} }
  },
  _clean(params) {                 // bỏ undefined/null, giữ kiểu nguyên thuỷ + object (json)
    const o = {};
    for (const k of Object.keys(params || {})) { const v = params[k]; if (v !== undefined && v !== null) o[k] = v; }
    return o;
  },

  // ================= EVENT HELPERS (đúng tên + param theo tracking plan) =================

  // -- Tiến trình / FTUE --
  tutorial(category, name, index) { this.event('tutorial', { tut_category: category, tut_name: name, tut_index: index }); },
  stageStart(stageIndex) { this.event('stage_start', { stage_index: stageIndex }); },
  stageEnd(stageIndex, duration, skillJson) { this.event('stage_end', { stage_index: stageIndex, duration, skill_json: skillJson ? JSON.stringify(skillJson) : undefined }); },
  statUpgrade(type, level, index) { this.event('stat_upgrade', { upgrade_type: type, upgrade_level: level, upgrade_index: index }); },

  // -- Tài nguyên --
  resourceEarn(d) { this._resource('resource_earn', d); },
  resourceBuy(d)  { this._resource('resource_buy', d); },
  resourceSpend(d){ this._resource('resource_spend', d); },
  _resource(name, { itemType = 'currency', itemName, source, sourceId, value, remain } = {}) {
    this.event(name, { item_type: itemType, item_name: itemName, source, source_id: sourceId, value, remain_value: remain });
  },

  // -- Unlock / điều hướng --
  featureUnlock(category, name) { this.event('feature_unlock', { feature_category: category, feature_name: name }); },
  // chỉ bắn LẦN ĐẦU cho mỗi feature (bền qua localStorage) → đúng định nghĩa "unlock lần đầu".
  featureUnlockOnce(category, name) {
    const up = this._load(); up._feat = up._feat || {};
    if (up._feat[name]) return; up._feat[name] = 1; this._save();
    this.featureUnlock(category, name);
  },
  buttonClick(screen, button) { this.event('button_click', { screen_name: screen, button_name: button }); },

  // -- Quảng cáo (IAA) -- format: banner|interstitial|video_rewarded
  adImpression(d) { this._iaaCount(); this.event('ad_impression', this._adParams(d)); },
  adRevenue(d)    { this.event('ad_revenue', this._adParams(d)); },
  adClick(d)      { this.event('ad_click', this._adParams(d)); },
  adShow({ format, placement } = {}) { this.event('ad_show', { ad_format: format, placement }); },
  adComplete({ format, placement, durationAd, endType, network, platform: plat, adUnitId } = {}) {
    this.event('ad_complete', { ad_platform: plat || 'Max', ad_network: network, ad_format: format, ad_unit_id: adUnitId, duration_ad: durationAd, placement, end_type: endType });
  },
  _adParams({ format, placement, network, value, currency = 'USD', adUnitId, platform: plat } = {}) {
    return { ad_platform: plat || 'Max', ad_network: network, ad_format: format, ad_unit_id: adUnitId, currency, value, placement };
  },
  // AppsFlyer riêng: af_ad_complete (ads_type: interstitial_ads|reward_ads)
  afAdComplete({ adsType, adsNetwork, adLocation, revenue, currency = 'USD' } = {}) {
    this.event('af_ad_complete', { player_id: str(this._userId), ads_type: adsType, ads_network: adsNetwork, ad_location: adLocation, revenue, currency });
  },

  // -- IAP --
  iapPurchase({ productId, triggerType, status, price, currency = 'USD', failReason, errorCode } = {}) {
    const ok = status ? 1 : 0;
    this.event('iap_purchase', { product_id: productId, trigger_type: triggerType, purchase_status: ok, price, currency, fail_reason: failReason, error_code: errorCode == null ? 'null' : str(errorCode) });
    if (ok) {   // cập nhật user property IAP
      const up = this._load(); up.is_iap_user = 1; up.iap_count = (+up.iap_count || 0) + 1; this._save(); this._pushUserProps();
      this.afPurchase({ productId, revenue: price });
    }
  },
  afPurchase({ productId, revenue } = {}) { this.event('af_purchase', { player_id: str(this._userId), product_id: productId, revenue }); },

  // -- Quest --
  rookieQuest(questId, questIndex) { this.event('rookie_quest', { quest_id: questId, quest_index: questIndex }); },

  // ---------- user-property counters ----------
  _iaaCount() { const up = this._load(); up.is_iaa_user = 1; up.iaa_count = (+up.iaa_count || 0) + 1; this._save(); this._pushUserProps(); },

  // ---------- FIREBASE sink (tuỳ chọn — auto khi plugin có) ----------
  _fb() { try { const P = (typeof window !== 'undefined' && window.Capacitor && window.Capacitor.Plugins) || null; return (P && P.FirebaseAnalytics) || null; } catch { return null; } },
  _fbSetUserId(id) { const fb = this._fb(); if (fb) { try { fb.setUserId({ userId: str(id) }); } catch {} } },
};
