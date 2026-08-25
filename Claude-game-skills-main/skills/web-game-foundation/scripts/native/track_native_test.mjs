// track_native_test.mjs — KIỂM CHỨNG tầng tracking trung tâm (game/js/track.js) theo tracking plan.
//
// Chứng minh: 1 event fan-out tới CẢ AppsFlyer LẪN Firebase; user properties cập nhật đúng
// (is_iap_user/iap_count/is_iaa_user/iaa_count); af_first_open chỉ 1 lần; helper bắn đúng tên + param.
// Mô phỏng device native: window.Capacitor.Plugins.{AppsFlyerPlugin, FirebaseAnalytics}.
//
// Chạy: node tools/track_native_test.mjs
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✓', m); } else { fail++; console.error('  ✗ FAIL:', m); } };

// localStorage mock (bền trong process)
const _ls = new Map();
globalThis.localStorage = { getItem: (k) => (_ls.has(k) ? _ls.get(k) : null), setItem: (k, v) => _ls.set(k, String(v)), removeItem: (k) => _ls.delete(k) };

// window/document tối giản (KHÔNG có location.search → debug off)
globalThis.window = { addEventListener() {}, removeEventListener() {} };
globalThis.document = { addEventListener() {}, removeEventListener() {} };

// sink mock
const af = { ev: [], add: [], cuid: null, initSDK: async () => ({ res: 'ok' }), logEvent: async (d) => { af.ev.push(d); }, setCustomerUserId: async (d) => { af.cuid = d.cuid; }, setAdditionalData: async (d) => { af.add.push(d.additionalData); }, getAppsFlyerUID: async () => ({ uid: 'AF-UID-123' }) };
const fb = { ev: [], props: {}, uid: null, logEvent: async (d) => { fb.ev.push(d); }, setUserProperty: async (d) => { fb.props[d.key] = d.value; }, setUserId: async (d) => { fb.uid = d.userId; } };
globalThis.window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: { AppsFlyerPlugin: af, FirebaseAnalytics: fb } };

const { AppsFlyer } = await import('../game/js/appsflyer.js');
const { Track } = await import('../game/js/track.js');

// AppsFlyer phải init trước để event đi qua sink AppsFlyer (ready=true)
await AppsFlyer.init();

const meta = { s: { gem: 50, coin: 100, wins: 1, losses: 0 }, matchesPlayed() { return this.s.wins + this.s.losses; } };

console.log('== INIT: af_first_open (1 lần) + user props ==');
Track.init({ meta, userId: 'p_abc' });
ok(af.ev.some(e => e.eventName === 'af_first_open'), 'AppsFlyer nhận af_first_open');
ok(fb.ev.some(e => e.name === 'af_first_open'), 'Firebase nhận af_first_open');
ok(af.cuid === 'p_abc' && fb.uid === 'p_abc', 'user_id gắn vào CẢ AppsFlyer (CUID) lẫn Firebase');
ok(fb.props.remain_gem === '50' && fb.props.remain_coin === '100', 'user props remain_gem/coin đẩy lên Firebase');
const before = af.ev.length;
Track.init({ meta, userId: 'p_abc' });   // gọi lại (giả lập relaunch) — KHÔNG bắn lại first_open
ok(!af.ev.slice(before).some(e => e.eventName === 'af_first_open'), 'af_first_open KHÔNG lặp lần 2');

console.log('== FAN-OUT: 1 event tới 2 sink ==');
af.ev.length = 0; fb.ev.length = 0;
Track.stageStart(3);
ok(af.ev.some(e => e.eventName === 'stage_start' && e.eventValue.stage_index === 3), 'AppsFlyer nhận stage_start{stage_index:3}');
ok(fb.ev.some(e => e.name === 'stage_start' && e.params.stage_index === 3), 'Firebase nhận stage_start{stage_index:3}');

console.log('== stage_end: duration + skill_json ==');
Track.stageEnd(3, 42, { jab: 2, special: 1 });
const se = fb.ev.find(e => e.name === 'stage_end');
ok(se && se.params.duration === 42 && JSON.parse(se.params.skill_json).special === 1, 'stage_end mang duration + skill_json (đã stringify)');

console.log('== IAP: iap_purchase → af_purchase + user prop is_iap_user ==');
af.ev.length = 0; fb.ev.length = 0;
Track.iapPurchase({ productId: 'removeads', triggerType: 'click', status: true, price: 2.99 });
ok(af.ev.some(e => e.eventName === 'iap_purchase' && e.eventValue.purchase_status === 1 && e.eventValue.price === 2.99), 'iap_purchase status=1 + price đúng');
ok(af.ev.some(e => e.eventName === 'af_purchase' && e.eventValue.product_id === 'removeads'), 'iap thành công kéo theo af_purchase');
ok(fb.props.is_iap_user === '1' && fb.props.iap_count === '1', 'user props: is_iap_user=1, iap_count=1');

console.log('== IAP fail: status=0, không af_purchase ==');
af.ev.length = 0;
Track.iapPurchase({ productId: 'gem1', triggerType: 'popup', status: false, price: 0.99, failReason: 'user_cancel' });
ok(af.ev.some(e => e.eventName === 'iap_purchase' && e.eventValue.purchase_status === 0 && e.eventValue.fail_reason === 'user_cancel'), 'iap_purchase fail: status=0 + fail_reason');
ok(!af.ev.some(e => e.eventName === 'af_purchase'), 'mua thất bại KHÔNG bắn af_purchase');

console.log('== IAA: ad_impression tăng iaa_count + af_ad_complete ==');
fb.props.iaa_count = undefined;
Track.adImpression({ format: 'video_rewarded', placement: 'daily_gem', network: 'Applovin' });
Track.adImpression({ format: 'banner', placement: 'battle' });
ok(fb.props.is_iaa_user === '1' && +fb.props.iaa_count === 2, 'user props: is_iaa_user=1, iaa_count=2');
Track.afAdComplete({ adsType: 'reward_ads', adsNetwork: 'applovin', adLocation: 'daily_gem' });
ok(af.ev.some(e => e.eventName === 'af_ad_complete' && e.eventValue.ads_type === 'reward_ads'), 'af_ad_complete{ads_type:reward_ads}');

console.log('== resource_earn: tên + param chuẩn ==');
af.ev.length = 0;
Track.resourceEarn({ itemName: 'coin', source: 'match_win', value: 30, remain: 130 });
const re = af.ev.find(e => e.eventName === 'resource_earn');
ok(re && re.eventValue.item_type === 'currency' && re.eventValue.item_name === 'coin' && re.eventValue.value === 30 && re.eventValue.remain_value === 130, 'resource_earn{item_type,item_name,value,remain_value}');

console.log('== feature_unlock chỉ LẦN ĐẦU ==');
af.ev.length = 0;
Track.featureUnlockOnce('monetization', 'shop');
Track.featureUnlockOnce('monetization', 'shop');
ok(af.ev.filter(e => e.eventName === 'feature_unlock').length === 1, 'feature_unlock("shop") chỉ bắn 1 lần');

console.log(`\n==> ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
