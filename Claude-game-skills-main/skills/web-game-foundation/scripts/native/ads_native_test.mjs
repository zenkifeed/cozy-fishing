// ads_native_test.mjs — KIỂM CHỨNG nhánh QC NATIVE (AppLovin MAX) chạy được, không cần thiết bị thật.
//
// Mục tiêu: chứng minh fix lỗi timing `deviceready` thực sự kích hoạt nhánh native và ad "hiện".
// Mô phỏng TRUNG THỰC môi trường device:
//   • window.applovin (plugin) clobber CHẬM — chỉ có SAU sự kiện `deviceready` (đúng như Cordova/Capacitor).
//   • cordova.fireWindowEvent → window.dispatchEvent (đúng như @capacitor/core/cordova.js đã đối chiếu).
//   • plugin mock theo đúng API www/applovinmax.js v2.1.0 (loadInterstitial/showInterstitial/events…).
//
// Chạy: node tools/ads_native_test.mjs
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) { pass++; console.log('  ✓', msg); } else { fail++; console.error('  ✗ FAIL:', msg); } };

// ---- EventTarget tối giản (giống window/document) ----
function makeTarget() {
  const map = {};
  return {
    addEventListener(t, fn) { (map[t] = map[t] || []).push(fn); },
    removeEventListener(t, fn) { if (map[t]) map[t] = map[t].filter(f => f !== fn); },
    dispatchEvent(ev) { (map[ev.type] || []).slice().forEach(fn => fn(ev)); return true; },
    _fire(type, data) { this.dispatchEvent(Object.assign({ type }, data || {})); },  // Cordova copy field thẳng lên event
  };
}

// ---- localStorage mock ----
const _ls = new Map();
globalThis.localStorage = {
  getItem: (k) => (_ls.has(k) ? _ls.get(k) : null),
  setItem: (k, v) => _ls.set(k, String(v)),
  removeItem: (k) => _ls.delete(k),
};

// ---- window / document ----
const win = makeTarget();
const doc = makeTarget();
doc.createElement = () => ({ classList: { add() {}, remove() {} }, querySelector: () => null, appendChild() {}, remove() {}, innerHTML: '' });
doc.body = { appendChild() {}, contains: () => false };
doc.getElementById = () => null;
globalThis.window = win;
globalThis.document = doc;
// requestAnimationFrame (dùng ở web fallback — không vào nhánh này nhưng để an toàn)
globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);

// cordova bridge: fireWindowEvent → window.dispatchEvent (khớp @capacitor/core/cordova.js)
globalThis.cordova = { fireWindowEvent: (type, data) => win._fire(type, data) };

// Capacitor: native iOS
globalThis.window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios' };

// ---- plugin AppLovin MAX mock (theo www/applovinmax.js v2.1.0 + native event bridge) ----
const readiness = {};
const calls = { showInterstitial: 0, showRewardedAd: 0, createBanner: 0, showBanner: 0, init: 0 };
const applovin = {
  initialize(key, cb) { calls.init++; setTimeout(() => cb({ countryCode: 'VN', isTablet: false }), 5); },
  setMuted() {}, setVerboseLogging() {}, showMediationDebugger() {}, setTestDeviceAdvertisingIds() {},
  loadInterstitial(id) { setTimeout(() => { readiness[id] = true; cordova.fireWindowEvent('OnInterstitialLoadedEvent', { adUnitId: id }); }, 5); },
  isInterstitialReady(id) { return readiness[id] === true; },
  showInterstitial(id) { calls.showInterstitial++; setTimeout(() => { readiness[id] = false; cordova.fireWindowEvent('OnInterstitialDisplayedEvent', { adUnitId: id }); cordova.fireWindowEvent('OnInterstitialHiddenEvent', { adUnitId: id }); }, 5); },
  loadRewardedAd(id) { setTimeout(() => { readiness[id] = true; cordova.fireWindowEvent('OnRewardedAdLoadedEvent', { adUnitId: id }); }, 5); },
  isRewardedAdReady(id) { return readiness[id] === true; },
  showRewardedAd(id, placement) { calls.showRewardedAd++; setTimeout(() => { readiness[id] = false; cordova.fireWindowEvent('OnRewardedAdReceivedRewardEvent', { adUnitId: id, placement, amount: 1 }); cordova.fireWindowEvent('OnRewardedAdHiddenEvent', { adUnitId: id }); }, 5); },
  createBanner(id) { calls.createBanner++; }, showBanner(id) { calls.showBanner++; }, hideBanner() {},
};

// ===================================================================
const { Ads } = await import('../game/js/ads.js');

console.log('== TIMING: init TRƯỚC deviceready, plugin clobber CHẬM ==');
// window.applovin CHƯA tồn tại tại thời điểm init (giống boot() chạy ở DOMContentLoaded)
ok(typeof window.applovin === 'undefined', 'tại init: window.applovin chưa có (mô phỏng đúng device)');
const initP = Ads.init({ removeAds: false });
ok(Ads.ready === false, 'init đang ĐỢI bridge — chưa vội fallback "web" (đây là chỗ bug cũ chết)');

// Plugin clobber + deviceready bắn ra (như Cordova bootstrap)
await sleep(20);
globalThis.window.applovin = applovin;
doc._fire('deviceready');

await initP;
ok(Ads.ready === true, 'sau deviceready: Ads.ready === true (nhánh NATIVE đã kích hoạt)');
ok(calls.init === 1, 'đã gọi applovin.initialize đúng 1 lần với SDK key');

await sleep(30);   // chờ _preload nạp xong (isReady = true)

console.log('== INTERSTITIAL: hiện thật qua plugin native ==');
Ads.noteMatchEnded(); Ads.noteMatchEnded(); Ads.noteMatchEnded();   // đủ minMatchGap (3)
ok(Ads.canInterstitial(99) === true, 'canInterstitial true khi đủ điều kiện tần suất');
const shown = await Ads.maybeInterstitial(99);
ok(shown === true, 'maybeInterstitial → true (ad đã hiện & đóng qua OnInterstitialHiddenEvent)');
ok(calls.showInterstitial === 1, 'đã gọi applovin.showInterstitial (native render)');

console.log('== REWARDED: xem xong & NHẬN thưởng ==');
const earned = await Ads.rewarded('daily_gem', 3);
ok(earned === true, 'rewarded → true (OnRewardedAdReceivedRewardEvent → nhận thưởng)');
ok(calls.showRewardedAd === 1, 'đã gọi applovin.showRewardedAd (native render)');

console.log('== BANNER: tạo & show qua plugin native ==');
await Ads.bannerShow();
ok(calls.createBanner === 1 && calls.showBanner === 1, 'đã gọi createBanner + showBanner (native)');

console.log(`\n==> ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
