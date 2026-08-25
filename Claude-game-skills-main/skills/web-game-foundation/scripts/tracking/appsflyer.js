// appsflyer.js — TẦNG ATTRIBUTION + ANALYTICS (AppsFlyer). 2 đường chạy chung 1 API (như ads.js/iap.js):
//   • NATIVE (iOS/Android): plugin CHÍNH CHỦ `appsflyer-capacitor-plugin` — đăng ký Capacitor plugin
//     tên "AppsFlyerPlugin", truy cập qua `window.Capacitor.Plugins.AppsFlyerPlugin`
//     (KHÁC AppLovin clobber `window.applovin`). `initSDK()` xong SDK tự start → gửi install + session.
//   • WEB (prototype trình duyệt): KHÔNG có SDK → mọi log thành no-op (chỉ console.info) → KHÔNG chặn gì.
//
// THUẦN tầng đo lường: KHÔNG đụng gameplay/kinh tế — chỉ gửi install + sự kiện (mua hàng, ad revenue).
// Doanh thu IAP log từ iap.js `_grant` (1 cửa, mọi đường mua đi qua đó). Key + appleAppId: monetize.js > APPSFLYER.
import { APPSFLYER, isNative, platform } from './monetize.js';

export const AppsFlyer = {
  ready: false,          // SDK đã init xong?
  _af: null,             // bridge Capacitor plugin (window.Capacitor.Plugins.AppsFlyerPlugin) — null nếu web

  // bridge native: plugin Capacitor đăng ký ở `Capacitor.Plugins` (KHÁC AppLovin clobber global window).
  _bridge() {
    try {
      const P = (typeof window !== 'undefined' && window.Capacitor && window.Capacitor.Plugins) || null;
      return (P && P.AppsFlyerPlugin) || null;
    } catch { return null; }
  },

  // ⚠️ TIMING (như ads.js/iap.js): plugin native chỉ sẵn sàng SAU sự kiện `deviceready`, mà boot() gọi
  // init() từ DOMContentLoaded (TRƯỚC đó). Đọc bridge ngay sẽ ra null → tưởng web → KHÔNG gửi install.
  // Vì vậy ĐỢI bridge (nghe deviceready + poll, có timeout) rồi mới init.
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

  // ---------- INIT ----------
  async init() {
    if (!isNative()) { console.info('[appsflyer] web prototype — bỏ qua SDK (không đo lường).'); return false; }
    this._af = this._bridge() || await this._waitBridge();
    if (!this._af || typeof this._af.initSDK !== 'function') {
      console.info('[appsflyer] plugin chưa sẵn (Capacitor.Plugins.AppsFlyerPlugin trống sau deviceready) — bỏ qua đo lường.');
      return false;
    }
    try {
      const res = await this._af.initSDK({
        devKey: APPSFLYER.devKey,
        appID: APPSFLYER.appleAppId || '',                       // iOS numeric App Store ID (rỗng vẫn init được)
        isDebug: !!APPSFLYER.isDebug,
        waitForATTUserAuthorization: APPSFLYER.attWaitSec || 0,   // delay install để kịp prompt ATT (nếu có)
        minTimeBetweenSessions: APPSFLYER.minTimeBetweenSessions,
        registerConversionListener: true,                        // nhận conversion data (nguồn cài đặt)
        manualStart: false,                                      // initSDK xong TỰ start (gửi install/session)
      });
      this.ready = true;
      console.info('[appsflyer] init OK ·', platform(), '· devKey …' + String(APPSFLYER.devKey).slice(-4),
        APPSFLYER.appleAppId ? '· appID ' + APPSFLYER.appleAppId : '· appID CHƯA điền (attribution iOS hạn chế)',
        res || '');
      return true;
    } catch (e) {
      console.warn('[appsflyer] initSDK lỗi:', e); this.ready = false; return false;
    }
  },

  // gắn id người chơi (nối attribution với tài khoản máy chủ) — gọi sau khi có pid (xem net.js).
  async setUserId(uid) {
    if (!this._af || !this.ready || !uid) return;
    try { await this._af.setCustomerUserId({ cuid: String(uid) }); }
    catch (e) { console.warn('[appsflyer] setCustomerUserId lỗi:', e); }
  },

  // ---------- SỰ KIỆN ----------
  // sự kiện tuỳ biến (tên af_* chuẩn AppsFlyer hoặc tên riêng). Web/SDK chưa sẵn → no-op log.
  async logEvent(eventName, eventValue = {}) {
    if (!this._af || !this.ready) { if (isNative()) console.info('[appsflyer] (skip) event', eventName, eventValue); return; }
    try { await this._af.logEvent({ eventName, eventValue }); }
    catch (e) { console.warn('[appsflyer] logEvent lỗi:', eventName, e); }
  },

  // doanh thu IAP — gọi từ iap.js `_grant` (1 cửa). Dùng sự kiện CHUẨN `af_purchase`.
  // ⚠️ priceUSD là giá ĐỀ XUẤT (catalog) → doanh thu XẤP XỈ. Muốn chính xác theo tiền tệ vùng + chống
  //    gian lận, dùng validateAndLogInAppPurchaseIos (receipt từ store) — xem docs/09.
  async logPurchase(product /*, grant */) {
    if (!product || !(product.priceUSD > 0)) return;   // chỉ log gói có doanh thu thật
    await this.logEvent('af_purchase', {
      af_revenue:    product.priceUSD,
      af_currency:   'USD',
      af_content_id: product.id,
      af_quantity:   1,
    });
  },

  // doanh thu quảng cáo (impression-level ad revenue) — gọi khi mạng ad trả revenue cho 1 impression.
  // mediationNetwork cố định 'applovin_max' (mạng mediation của dự án). Hiện chưa nối tự động vì
  // `cordova-plugin-applovin-max` chưa expose sự kiện revenue-paid; để sẵn API + hướng dẫn ở docs/09.
  async logAdRevenue({ revenue, currency = 'USD', network = 'applovin', adType } = {}) {
    if (!this._af || !this.ready || !(revenue > 0)) return;
    try {
      await this._af.logAdRevenue({
        monetizationNetwork: network,
        mediationNetwork: 'applovin_max',
        currencyIso4217Code: currency,
        revenue,
        additionalParameters: adType ? { ad_type: adType } : undefined,
      });
    } catch (e) { console.warn('[appsflyer] logAdRevenue lỗi:', e); }
  },
};
