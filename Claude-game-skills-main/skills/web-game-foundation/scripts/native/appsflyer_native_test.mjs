// appsflyer_native_test.mjs — KIỂM CHỨNG nhánh ATTRIBUTION NATIVE (AppsFlyer) chạy được, không cần device.
//
// Mục tiêu: chứng minh tầng appsflyer.js (1) ĐỢI bridge qua `deviceready` (không vội fallback "web"),
// (2) gọi initSDK đúng key/options, (3) gửi af_purchase với doanh thu khi mua, (4) gắn CUID.
// Mô phỏng TRUNG THỰC môi trường device:
//   • window.Capacitor.Plugins.AppsFlyerPlugin (plugin Capacitor) chỉ có SAU `deviceready` (clobber chậm).
//   • plugin mock theo đúng API appsflyer-capacitor-plugin v6 (initSDK/logEvent/setCustomerUserId…).
//
// Chạy: node tools/appsflyer_native_test.mjs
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
    _fire(type, data) { this.dispatchEvent(Object.assign({ type }, data || {})); },
  };
}

// ---- localStorage mock (engine/net không dùng ở test này nhưng để an toàn) ----
const _ls = new Map();
globalThis.localStorage = { getItem: (k) => (_ls.has(k) ? _ls.get(k) : null), setItem: (k, v) => _ls.set(k, String(v)), removeItem: (k) => _ls.delete(k) };

// ---- window / document ----
const win = makeTarget();
const doc = makeTarget();
globalThis.window = win;
globalThis.document = doc;

// Capacitor: native iOS (Plugins TRỐNG lúc đầu — plugin clobber sau deviceready)
globalThis.window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: {} };

// ---- plugin AppsFlyer mock (theo appsflyer-capacitor-plugin v6) ----
const calls = { initSDK: 0, logEvent: [], setCustomerUserId: [] };
const AppsFlyerPlugin = {
  async initSDK(opts) { calls.initSDK++; calls.initOpts = opts; return { res: 'ok' }; },
  async logEvent(data) { calls.logEvent.push(data); return { res: 'ok' }; },
  async setCustomerUserId(data) { calls.setCustomerUserId.push(data); },
  async logAdRevenue() {},
};

// ===================================================================
const { AppsFlyer } = await import('../game/js/appsflyer.js');
const { APPSFLYER } = await import('../game/js/monetize.js');

console.log('== TIMING: init TRƯỚC deviceready, plugin clobber CHẬM ==');
ok(typeof window.Capacitor.Plugins.AppsFlyerPlugin === 'undefined', 'tại init: plugin chưa có (mô phỏng đúng device)');
const initP = AppsFlyer.init();
ok(AppsFlyer.ready === false, 'init đang ĐỢI bridge — chưa vội bỏ qua như "web"');

// Plugin clobber + deviceready bắn ra (như Capacitor/Cordova bootstrap)
await sleep(20);
globalThis.window.Capacitor.Plugins.AppsFlyerPlugin = AppsFlyerPlugin;
doc._fire('deviceready');

const inited = await initP;
ok(inited === true && AppsFlyer.ready === true, 'sau deviceready: init thành công (nhánh NATIVE đã kích hoạt)');
ok(calls.initSDK === 1, 'đã gọi initSDK đúng 1 lần');
ok(calls.initOpts && calls.initOpts.devKey === APPSFLYER.devKey, 'initSDK nhận đúng devKey từ monetize.js');
ok(calls.initOpts && calls.initOpts.manualStart === false, 'manualStart=false → SDK tự start (gửi install)');

console.log('== CUID: gắn token người chơi ==');
await AppsFlyer.setUserId('p_test123');
ok(calls.setCustomerUserId.length === 1 && calls.setCustomerUserId[0].cuid === 'p_test123', 'setCustomerUserId gửi đúng cuid');

console.log('== PURCHASE: af_purchase với doanh thu ==');
await AppsFlyer.logPurchase({ id: 'com.yourco.yourgame.gems.tier3', priceUSD: 9.99 });
const ev = calls.logEvent.find(e => e.eventName === 'af_purchase');
ok(!!ev, 'đã gửi sự kiện chuẩn af_purchase');
ok(ev && ev.eventValue.af_revenue === 9.99 && ev.eventValue.af_currency === 'USD', 'af_purchase mang đúng doanh thu + tiền tệ');
ok(ev && ev.eventValue.af_content_id === 'com.yourco.yourgame.gems.tier3', 'af_purchase mang đúng product id');

console.log('== GUARD: gói miễn phí KHÔNG log doanh thu ==');
const before = calls.logEvent.length;
await AppsFlyer.logPurchase({ id: 'freebie', priceUSD: 0 });
ok(calls.logEvent.length === before, 'priceUSD=0 → KHÔNG gửi af_purchase (không doanh thu ảo)');

console.log('== EVENT: sự kiện tuỳ biến ==');
await AppsFlyer.logEvent('af_level_achieved', { af_level: 5 });
ok(calls.logEvent.some(e => e.eventName === 'af_level_achieved'), 'logEvent tuỳ biến gửi qua plugin');

console.log(`\n==> ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
