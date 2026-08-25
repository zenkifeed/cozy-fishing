// monetize.js — NGUỒN CHÂN LÝ DUY NHẤT cho khoá quảng cáo (AppLovin MAX) + danh mục IAP.
// Cả ads.js lẫn iap.js import từ đây → đổi key 1 chỗ. Mirror sang data/economy.json (khối ads/iap)
// cho GDD + docs/09-ads-iap-store-setup.md cho setup store.
//
// ⚠️ KEY lấy từ bảng key của dự án (ảnh "Keys"): nếu OCR sai 1 ký tự, sửa Ở ĐÂY.
//    AppLovin ad unit id thường 16 ký tự hex — đối chiếu lại trên dashboard AppLovin trước khi build thật.

import { PREMIUM_HEROES } from './data.js';   // gói hero premium sinh từ pool này (DRY)

// ----- APPLOVIN MAX -----
// applovinSdkKey: 1 key/app (Info.plist iOS + AndroidManifest). adUnits tách theo nền tảng:
//   ios  = cột "SM004i" · android = cột "Sm004a" trong bảng key.
export const MAX = {
  sdkKey: 'YOUR_APPLOVIN_SDK_KEY',          // ⚠️ replace: AppLovin dashboard > Account > Keys
  package: 'com.yourco.yourgame',
  adUnits: {
    ios: {
      rewarded:     'YOUR_IOS_REWARDED_AD_UNIT',
      interstitial: 'YOUR_IOS_INTERSTITIAL_AD_UNIT',
      banner:       'YOUR_IOS_BANNER_AD_UNIT',
    },
    android: {
      rewarded:     'YOUR_ANDROID_REWARDED_AD_UNIT',
      interstitial: 'YOUR_ANDROID_INTERSTITIAL_AD_UNIT',
      banner:       'YOUR_ANDROID_BANNER_AD_UNIT',
    },
  },
};

// ----- APPSFLYER (ATTRIBUTION + ANALYTICS) -----
// 1 dev key/app (DÙNG CHUNG iOS + Android). Plugin CHÍNH CHỦ `appsflyer-capacitor-plugin` đăng ký
// Capacitor plugin tên "AppsFlyerPlugin" (truy cập qua window.Capacitor.Plugins.AppsFlyerPlugin —
// KHÁC AppLovin clobber window.applovin). Tầng đo lường ở game/js/appsflyer.js. Setup: docs/09.
//   • appleAppId = ID SỐ trên App Store (vd '1234567890') — điền sau khi tạo app ở App Store Connect.
//     Cần cho attribution/deeplink iOS; ĐỂ RỖNG vẫn init được (install + sự kiện vẫn gửi).
export const APPSFLYER = {
  devKey: 'YOUR_APPSFLYER_DEV_KEY',   // ⚠️ replace: AppsFlyer dashboard > App Settings > dev key (22 chars).
  appleAppId: '',                      // TODO: điền App Store numeric ID sau khi tạo app trên ASC.
  isDebug: false,                      // bật true khi test (log AppsFlyer trên device) · TẮT khi phát hành.
  attWaitSec: 10,                      // chờ tối đa 10s cho prompt ATT trước khi gửi install (0 = không chờ).
  minTimeBetweenSessions: 5,           // gộp 2 lần mở app trong 5s thành 1 session (mặc định AppsFlyer).
};

// ----- ĐIỀU PHỐI QUẢNG CÁO (design "không phá vui") -----
// Triết lý: REWARDED là trục chính (người chơi TỰ CHỌN xem để nhận lợi) → doanh thu cao + thiện cảm.
//   INTERSTITIAL chỉ chen ở "điểm nghỉ" tự nhiên (sau trận), có TRẦN tần suất + ân hạn tân thủ.
//   BANNER chỉ ở màn menu (KHÔNG trong trận / kết quả / cutscene). Mua "Gỡ QC" tắt banner+inter.
export const AD_POLICY = {
  // INTERSTITIAL: chen sau khi RỜI màn kết quả về Home.
  interstitial: {
    minMatchGap: 3,        // tối thiểu 3 trận giữa 2 lần chen
    minSecondsGap: 90,     // và tối thiểu 90s thực
    graceMatches: 4,       // 4 trận đầu đời KHÔNG chen (onboarding sạch)
    afterRewardedCooldownSec: 45,  // vừa xem rewarded xong thì khoan chen inter
  },
  // REWARDED: các điểm thưởng tự nguyện + trần/ngày để không lạm phát kinh tế.
  rewarded: {
    doubleMatchCoin: { mult: 2 },                 // kết trận thắng → ×2 coin (không giới hạn — chỉ khi thắng)
    freeSkipBox:     { perDay: 3 },               // mở nhanh rương bằng QC thay vì gem (3 lần/ngày)
    dailyGem:        { perDay: 3, gem: 15 },       // "Quà Gem" ở Home (15 gem/lần, 3 lần/ngày)
    survivalRevive:  { perRun: 1 },               // hồi sinh 1 lần/lượt Sống Còn
  },
};

// ----- DANH MỤC IAP (product id setup lên App Store Connect / Google Play) -----
// id theo chuẩn reverse-DNS dưới bundle com.yourco.yourgame.
//   kind: 'consumable' (gem/quà tiêu hao) · 'nonconsumable' (gỡ QC) · 'nonconsumable_seasonal' (pass mùa)
//   subscription (VIP) tách ở SUBS bên dưới.
// priceUSD = bậc giá đề xuất (tham chiếu — giá thật set trên store theo App Store Tier).
// grant = quà cấp khi mua (gem/coin/box/flag) — iap.js đọc khối này để cộng tài nguyên.
// Bậc giá gói hero theo TIER sức mạnh (mạnh = đắt + quà to). APEX = outlier (rebirth) đắt nhất.
const PREMIUM_HERO_BUNDLE = {
  APEX: { price:19.99, gem:600, box:'legendary', tag:'APEX · MẠNH NHẤT' },
  S:    { price:19.99, gem:500, box:'legendary', tag:'TIER S' },
  A:    { price:9.99,  gem:300, box:'gold',      tag:'TIER A' },
  B:    { price:4.99,  gem:150, box:'silver',    tag:'TIER B · DỄ KIẾM' },
};

export const IAP_PRODUCTS = [
  // —— Gói Gem (consumable) — “bonus %” tăng dần để dồn về gói lớn ——
  { id:'com.yourco.yourgame.gems.tier1', kind:'consumable', name:'Nắm Gem',     priceUSD:0.99,  icon:'💎', grant:{ gem:80 } },
  { id:'com.yourco.yourgame.gems.tier2', kind:'consumable', name:'Túi Gem',     priceUSD:4.99,  icon:'💎', grant:{ gem:500  }, bonusPct:25, tag:'PHỔ BIẾN' },
  { id:'com.yourco.yourgame.gems.tier3', kind:'consumable', name:'Rương Gem',   priceUSD:9.99,  icon:'💎', grant:{ gem:1200 }, bonusPct:50, tag:'GIÁ TRỊ' },
  { id:'com.yourco.yourgame.gems.tier4', kind:'consumable', name:'Hòm Gem',     priceUSD:19.99, icon:'💎', grant:{ gem:2800 }, bonusPct:75 },
  { id:'com.yourco.yourgame.gems.tier5', kind:'consumable', name:'Núi Gem',     priceUSD:49.99, icon:'💎', grant:{ gem:7500 }, bonusPct:100, tag:'+100% LỜI' },
  { id:'com.yourco.yourgame.gems.tier6', kind:'consumable', name:'Mỏ Gem',      priceUSD:99.99, icon:'💎', grant:{ gem:16000 }, bonusPct:120, tag:'TỐT NHẤT' },

  // —— Gỡ Quảng Cáo (non-consumable) — tắt banner + interstitial; rewarded vẫn dùng được để nhận quà ——
  { id:'com.yourco.yourgame.removeads', kind:'nonconsumable', name:'Gỡ Quảng Cáo', priceUSD:2.99, icon:'🚫',
    grant:{ removeAds:true, gem:100 }, tag:'+100💎', desc:'Tắt banner & quảng cáo chen — tặng kèm 100💎. Quảng cáo nhận thưởng vẫn xem được.' },

  // —— Starter Pack (consumable, MUA 1 LẦN — FOMO tân thủ) ——
  { id:'com.yourco.yourgame.starterpack', kind:'consumable', name:'Gói Tân Thủ', priceUSD:2.99, icon:'🎁',
    oneTime:true, grant:{ gem:300, coin:3000, box:'gold' }, tag:'1 LẦN · +600% GIÁ TRỊ',
    desc:'300💎 + 🪙3.000 + 🎁 Hộp Vàng. Chỉ mua được MỘT lần.' },

  // —— Premium Battle Pass (consumable theo MÙA — mở track premium mùa hiện tại) ——
  { id:'com.yourco.yourgame.battlepass.premium', kind:'consumable', name:'Premium Pass', priceUSD:4.99, icon:'🎫',
    seasonal:true, grant:{ passPremium:true }, desc:'Mở toàn bộ track PREMIUM của Battle Pass mùa này.' },

  // —— GÓI HERO PREMIUM (mỗi hero 1 gói, MUA 1 LẦN) — sinh tự động từ PREMIUM_HEROES (DRY) ——
  // GIÁ THEO TIER SỨC MẠNH (premium_sim.mjs): mạnh hơn = đắt + quà to hơn. apex (rebirth) đắt nhất.
  // Liveops dùng h.liveopsRarity để xếp độ hiếm "lên kệ" (banner/flash-sale/đua hạng).
  ...PREMIUM_HEROES.map(h => {
    const t = PREMIUM_HERO_BUNDLE[h.apex ? 'APEX' : h.tier] || PREMIUM_HERO_BUNDLE.A;
    return {
      id: `com.yourco.yourgame.hero.${h.id.replace('hero_pm_', '')}`,
      kind: 'consumable', oneTime: true, name: `Gói ${h.name}`, priceUSD: t.price, icon: h.emoji,
      grant: { heroes: [h.id], gem: t.gem, box: t.box }, tag: t.tag,
      desc: `Mở khoá ${h.emoji} ${h.name} (Tier ${h.tier}${h.apex ? ' · APEX' : ''} · ${h.archetype}) + ${t.gem}💎 + hộp. Mua 1 lần.`,
    };
  }),

  // —— GÓI SƯU TẬP (whale) — toàn bộ 10 hero premium + quà lớn ——
  { id:'com.yourco.yourgame.hero.collector', kind:'consumable', oneTime:true, name:'Gói Sưu Tập Huyền Thoại',
    priceUSD:49.99, icon:'🏆', grant:{ heroes: PREMIUM_HEROES.map(h => h.id), gem:1500, box:'legendary' },
    tag:'TRỌN BỘ 10', desc:'Mở khoá TRỌN BỘ 10 đấu thủ premium + 1.500💎 + 🎁 Hộp Huyền Thoại. Mua 1 lần.' },
];

// —— VIP / Thẻ Tháng (auto-renewable subscription) ——
//    Lợi ích: quà gem mỗi ngày + gỡ QC + perk. App Store: nhóm subscription "slapstick_vip".
export const IAP_SUBS = [
  { id:'com.yourco.yourgame.vip.monthly', kind:'subscription', group:'slapstick_vip',
    name:'Thẻ VIP Tháng', priceUSD:4.99, period:'P1M', icon:'👑',
    grant:{ removeAds:true, vipDailyGem:50 }, desc:'Mỗi ngày +50💎, gỡ QC, +10% coin. Tự gia hạn hàng tháng.' },
];

export const IAP_BY_ID = Object.fromEntries([...IAP_PRODUCTS, ...IAP_SUBS].map(p => [p.id, p]));

// ===================================================================
// PHÂN KHÚC + ƯU ĐÃI GIỚI HẠN (segmentation & limited offers)
// -------------------------------------------------------------------
// Triết lý (casual hybrid IAA+IAP): KHÔNG bày cả menu cùng lúc. Mỗi người
// chơi, ở mỗi thời điểm, chỉ thấy ĐÚNG vài offer hợp với:
//   1) GIAI ĐOẠN tiến trình (early/mid/late — số trận đã chơi),
//   2) PHÂN KHÚC chi tiêu (free → minnow → dolphin → whale),
//   3) CỬA SỔ thời gian (limited offer + đồng hồ FOMO).
// Mirror data/economy.json > segmentation + docs/03-economy-monetization.md.
// Resolver đọc state người chơi nằm ở engine.js (Meta.offerState) — file này
// chỉ giữ NGƯỠNG (data thuần), không phụ thuộc Meta.
// ===================================================================

// Phân khúc theo TỔNG chi tiêu thật (USD). free = chưa nạp đồng nào.
export function spendTier(usd) {
  if (!usd || usd <= 0) return 'free';
  if (usd < 10)  return 'minnow';   // cá nhỏ: đã phá băng, mua gói rẻ
  if (usd < 50)  return 'dolphin';  // cá heo: mua đều, gói giá trị + hero
  return 'whale';                   // cá voi: gói lớn, sưu tập, apex
}
export const SPEND_TIERS = [
  { id: 'free',    label: 'F2P · chưa nạp', goal: 'phá băng lần đầu (starter rẻ + gỡ QC)' },
  { id: 'minnow',  label: 'Cá nhỏ · <$10',  goal: 'tạo thói quen (pass + value bundle)' },
  { id: 'dolphin', label: 'Cá heo · <$50',  goal: 'gắn kết sâu (VIP + hero rotation)' },
  { id: 'whale',   label: 'Cá voi · ≥$50',  goal: 'tối đa hoá (sưu tập + apex + gem lớn)' },
];

// Phân LOẠI 1 product về "lớp offer" (sống sót qua việc sinh gói hero động).
export function offerClass(p) {
  if (!p || !p.id) return null;
  if (/\.gems\./.test(p.id))               return 'gem';
  if (/\.removeads$/.test(p.id))           return 'removeads';
  if (/\.starterpack$/.test(p.id))         return 'starter';
  if (/\.battlepass\.premium$/.test(p.id)) return 'pass';
  if (/\.vip\./.test(p.id))                return 'vip';
  if (/\.hero\.collector$/.test(p.id))     return 'collector';
  if (p.grant && p.grant.heroes && p.grant.heroes.length === 1) return 'hero';
  return 'other';
}

// LUẬT GATE theo lớp offer:
//   segments  = phân khúc được THẤY offer này (ngoài phân khúc → ẩn).
//   minMatch  = số trận tối thiểu (bám FEATURE_UNLOCKS để hợp ngữ cảnh).
//   windowH   = ƯU ĐÃI GIỚI HẠN: chỉ sống windowH giờ kể từ firstSeen, hết giờ → ẩn (FOMO).
//   needPremium = cần đã sở hữu ≥N hero premium mới mở (nhử whale sau khi đã nếm).
//   featuredOnly = chỉ hiện gói hero TUẦN NÀY (featuredHero), không đổ cả 10.
//   allTo     = phân khúc được mở lối "Xem tất cả" (full roster hero) — phần còn lại chỉ thấy 1.
//   weight    = ưu tiên khi chọn 1 offer NỔI BẬT (featured slot). Cao = ưu tiên.
export const OFFER_GATING = {
  // F2P: chỉ starter (rẻ, 1 lần, 72h FOMO) → cú phá băng đầu tiên.
  starter:   { segments: ['free'],                                 minMatch: 3,  windowH: 72, weight: 100 },
  // Gỡ QC: hiện khi người chơi ĐÃ NẾM quảng cáo (banner/inter xuất hiện ~trận 10).
  removeads: { segments: ['free', 'minnow'],                       minMatch: 10,             weight: 60 },
  // Premium Pass: mở đúng lúc Battle Pass mở (trận 12) — doanh thu mùa ổn định.
  pass:      { segments: ['free', 'minnow', 'dolphin', 'whale'],   minMatch: 12,             weight: 70 },
  // VIP sub: chỉ mời người đã có thói quen chi (minnow+), khi đã chơi đều (trận 20).
  vip:       { segments: ['minnow', 'dolphin', 'whale'],           minMatch: 20,             weight: 55 },
  // Gói hero: mở khi người chơi quan tâm SƯU TẦM (roster, trận 25). Chỉ hiện HERO TUẦN NÀY;
  //   full roster ("Xem tất cả") chỉ mở cho dolphin/whale late-game.
  hero:      { segments: ['free', 'minnow', 'dolphin', 'whale'],   minMatch: 25, featuredOnly: true,
               allTo: ['dolphin', 'whale'],                                                  weight: 50 },
  // Gói Sưu Tập $49.99: whale/dolphin, late-game, và CHỈ sau khi đã sở hữu ≥2 hero premium.
  collector: { segments: ['dolphin', 'whale'],                     minMatch: 30, needPremium: 2, weight: 40 },
  // Nạp gem: ai cũng thấy từ khi mở Cửa Hàng — nhưng UI nhấn mạnh bậc HỢP phân khúc.
  gem:       { segments: ['free', 'minnow', 'dolphin', 'whale'],   minMatch: 5,              weight: 10 },
};

// Bậc gem được NHẤN (recommended) theo phân khúc — không ẩn bậc khác, chỉ gợi ý đúng tầm.
export const GEM_FOCUS = {
  free:    'com.yourco.yourgame.gems.tier1',   // nhử bằng gói rẻ nhất
  minnow:  'com.yourco.yourgame.gems.tier2',   // $4.99 "phổ biến"
  dolphin: 'com.yourco.yourgame.gems.tier3',   // $9.99 "giá trị"
  whale:   'com.yourco.yourgame.gems.tier5',   // $49.99 "+100% lời"
};

// nền tảng hiện tại (cho việc chọn ad unit). Capacitor expose getPlatform(); web fallback → 'web'.
export function platform() {
  try {
    const cap = (typeof window !== 'undefined') && window.Capacitor;
    if (cap && typeof cap.getPlatform === 'function') return cap.getPlatform();   // 'ios' | 'android' | 'web'
  } catch {}
  return 'web';
}
// đang chạy trong app native (Capacitor) hay web prototype?
export function isNative() {
  try {
    const cap = (typeof window !== 'undefined') && window.Capacitor;
    return !!(cap && (typeof cap.isNativePlatform === 'function' ? cap.isNativePlatform() : cap.isNative));
  } catch { return false; }
}
// ad unit id theo nền tảng cho 1 loại (rewarded/interstitial/banner). Web → dùng bộ iOS (chỉ để log).
export function adUnit(kind) {
  const p = platform();
  const set = MAX.adUnits[p] || MAX.adUnits.ios;
  return set[kind];
}
