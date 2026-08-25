// iap.js — TẦNG MUA HÀNG (In-App Purchase). Như ads.js: 2 đường chạy chung 1 API.
//   • NATIVE: cầu nối plugin store (cordova-plugin-purchase / CdvPurchase hoặc Capacitor IAP).
//   • WEB (prototype): hộp xác nhận MÔ PHỎNG → cấp quà ngay để test luồng store, KHÔNG tính tiền thật.
//
// Catalog + product id ở monetize.js (mirror docs/09 setup store). Mọi quà cấp QUA Meta (1 cửa).
import { IAP_PRODUCTS, IAP_SUBS, IAP_BY_ID, isNative, platform } from './monetize.js';
import { Meta } from './engine.js';
import { Ads } from './ads.js';
import { Track } from './track.js';

export const IAP = {
  ready: false,
  _store: null,         // bridge native (nếu có)
  products: [],         // catalog (kèm giá localized nếu store trả về)
  onGrant: null,        // hook UI: (product, grant) → hiện màn "mua thành công + nhận được gì". Set ở ui.js.

  async init() {
    this.products = [...IAP_PRODUCTS, ...IAP_SUBS];
    // ⚠️ TIMING (như ads.js): plugin Cordova clobber `window.CdvPurchase` CHỈ SAU `deviceready`, mà
    // boot() gọi init() từ DOMContentLoaded (trước deviceready) → đọc ngay sẽ ra null → tưởng web.
    // Native phải ĐỢI store sẵn sàng rồi mới đăng ký catalog.
    if (isNative()) await this._waitStore();
    this._store = this._findStore();
    if (isNative() && this._store) {
      try { await this._registerNative(); this.ready = true; }
      catch (e) { console.warn('[iap] native init lỗi, dùng web fallback:', e); this.ready = false; }
    } else {
      this.ready = false;
      if (platform() !== 'web') console.info('[iap] plugin IAP chưa cài — chạy chế độ mô phỏng.');
    }
    // áp lại quyền lợi đã mua (vd Gỡ QC) khi khởi động
    if (Meta.s && Meta.s.removeAds) Ads.setRemoveAds(true);
    return this.ready;
  },

  // dò bridge store: CdvPurchase (cordova-plugin-purchase) ở window.CdvPurchase; Capacitor community IAP ở Plugins.
  _findStore() {
    const P = (typeof window !== 'undefined' && window.Capacitor && window.Capacitor.Plugins) || {};
    return (typeof window !== 'undefined' && window.CdvPurchase) ? window.CdvPurchase
      : (P.InAppPurchases || P.CapacitorPurchases || null);
  },

  // đợi cordova clobber bridge store (sự kiện `deviceready`). Nghe deviceready + poll, có timeout.
  _waitStore(timeoutMs = 8000) {
    return new Promise((resolve) => {
      if (this._findStore()) return resolve();
      let done = false;
      const finish = () => {
        if (done) return; done = true;
        clearInterval(poll); try { document.removeEventListener('deviceready', finish); } catch {}
        resolve();
      };
      try { document.addEventListener('deviceready', finish, { once: true }); } catch {}
      const poll = setInterval(() => { if (this._findStore()) finish(); }, 100);
      setTimeout(finish, timeoutMs);
    });
  },

  // đăng ký catalog + handler với plugin native (cấu trúc CdvPurchase v13). Bọc try/catch mềm vì
  // API chính xác phụ thuộc phiên bản plugin được cài — đối chiếu docs plugin khi build thật.
  async _registerNative() {
    const S = this._store; if (!S || !S.store) return;
    const store = S.store;
    const typeOf = (p) => p.kind === 'subscription' ? S.ProductType.PAID_SUBSCRIPTION
      : p.kind === 'nonconsumable' ? S.ProductType.NON_CONSUMABLE : S.ProductType.CONSUMABLE;
    this.products.forEach(p => store.register({ id: p.id, type: typeOf(p), platform: S.Platform.APPLE_APPSTORE }));
    store.when().approved(t => t.verify());
    store.when().verified(r => { r.finish(); });
    store.when().finished(t => { (t.products || []).forEach(pr => this._grant(pr.id)); });
    await store.initialize([S.Platform.APPLE_APPSTORE]);
    // map giá localized từ store về catalog (hiển thị đúng tiền tệ vùng)
    this.products.forEach(p => { const sp = store.get(p.id); if (sp && sp.pricing) p.localizedPrice = sp.pricing.price; });
  },

  // giá hiển thị: ưu tiên localized từ store; fallback "$x.xx"
  priceText(p) { return p.localizedPrice || ('$' + p.priceUSD.toFixed(2)); },

  // sản phẩm mua được không? (oneTime/seasonal đã mua → ẩn/disable)
  owned(id) {
    const p = IAP_BY_ID[id]; if (!p) return false;
    if (p.kind === 'nonconsumable') return !!(Meta.s.iap && Meta.s.iap.owned.includes(id));
    if (p.oneTime) return !!(Meta.s.iap && Meta.s.iap.owned.includes(id));
    if (p.seasonal) return Meta.passInfo && Meta.passInfo().premium;   // pass mùa này đã mở?
    return false;   // consumable mua lại được
  },

  // ---------- MUA ----------
  // Trả { ok, product, grant } hoặc { err }. Native: chờ store; web: xác nhận mô phỏng rồi cấp quà.
  async purchase(id) {
    const p = IAP_BY_ID[id]; if (!p) return { err: 'bad' };
    if (this.owned(id)) return { err: 'owned' };
    if (this._store && this.ready) {
      try {
        const offer = this._store.store.get(id) && this._store.store.get(id).getOffer();
        if (offer) await offer.order();        // grant chạy ở handler finished() → _grant()
        return { ok: true, product: p, pending: true };
      } catch (e) {
        console.warn('[iap] order lỗi:', e);
        Track.iapPurchase({ productId: id, triggerType: 'click', status: false, price: p.priceUSD, failReason: 'order_error', errorCode: e && e.code });
        return { err: 'failed' };
      }
    }
    // web fallback: hộp xác nhận mô phỏng
    const ok = await this._webConfirm(p);
    if (!ok) { Track.iapPurchase({ productId: id, triggerType: 'popup', status: false, price: p.priceUSD, failReason: 'user_cancel' }); return { err: 'cancel' }; }
    const grant = this._grant(id);
    return { ok: true, product: p, grant };
  },

  // ---------- CẤP QUÀ (1 cửa) ----------
  // đọc product.grant → cộng tài nguyên qua Meta. Idempotent cho nonconsumable/oneTime (đánh dấu owned).
  _grant(id) {
    const p = IAP_BY_ID[id]; if (!p) return null;
    const g = p.grant || {};
    Meta.s.iap = Meta.s.iap || { owned: [], vip: null };
    if ((p.kind === 'nonconsumable' || p.oneTime) && Meta.s.iap.owned.includes(id)) return g;   // không cấp lại
    Meta.recordSpend(p.priceUSD || 0);   // ghi nhận chi tiêu THẬT → cập nhật phân khúc (free→minnow→dolphin→whale)
    // TRACKING (1 cửa): iap_purchase thành công → tự kèm af_purchase + cập nhật is_iap_user/iap_count.
    Track.iapPurchase({ productId: id, triggerType: 'click', status: true, price: p.priceUSD, currency: 'USD' });
    if (g.gem)  Meta.grantGems(g.gem);
    if (g.coin) { Meta.s.coin += g.coin; }
    if (g.box)  Meta.grantBox(g.box);                 // mở NGAY → item vào kho (đã gồm save)
    if (g.heroes) g.heroes.forEach(h => Meta.grantHero(h));   // PREMIUM hero bundle → cấp hero vào roster
    if (g.removeAds) { Meta.setRemoveAds(true); Ads.setRemoveAds(true); }
    if (g.passPremium) Meta.activatePassPremium();
    if (g.vipDailyGem) Meta.activateVip(id, g.vipDailyGem);
    if (p.kind === 'nonconsumable' || p.oneTime) { if (!Meta.s.iap.owned.includes(id)) Meta.s.iap.owned.push(id); }
    Meta.save();
    // TRACKING: tài nguyên nhận QUA IAP (resource_buy) + đồng bộ user props (remain_*).
    if (g.gem)  Track.resourceBuy({ itemName: 'gem',  source: 'shop', sourceId: id, value: g.gem,  remain: Meta.s.gem });
    if (g.coin) Track.resourceBuy({ itemName: 'coin', source: 'shop', sourceId: id, value: g.coin, remain: Meta.s.coin });
    Track.syncFromMeta(Meta);
    // BÁO UI: _grant là CỬA DUY NHẤT cấp quà → 1 điểm thông báo bao trùm MỌI đường mua
    // (web mô phỏng cấp ngay; native cấp ở handler finished() sau khi store xác nhận).
    try { if (typeof this.onGrant === 'function') this.onGrant(p, g); } catch (e) { console.warn('[iap] onGrant lỗi:', e); }
    return g;
  },

  // ---------- KHÔI PHỤC (nút bắt buộc cho App Store với non-consumable/subscription) ----------
  async restore() {
    if (this._store && this.ready) {
      try { await this._store.store.restorePurchases(); return { ok: true }; }
      catch (e) { return { err: 'failed' }; }
    }
    // web: không có gì để khôi phục (mô phỏng)
    return { ok: true, web: true };
  },

  // ---------- WEB FALLBACK: hộp xác nhận mô phỏng ----------
  _webConfirm(p) {
    return new Promise((resolve) => {
      const ov = document.createElement('div');
      ov.className = 'iap-sim';
      const bonus = p.bonusPct ? `<span class="iaps-bonus">+${p.bonusPct}% lời</span>` : '';
      ov.innerHTML = `
        <div class="iap-sim-card">
          <div class="iaps-head">Xác nhận mua <i>(MÔ PHỎNG)</i></div>
          <div class="iaps-ic">${p.icon || '🛒'}</div>
          <div class="iaps-name">${p.name} ${bonus}</div>
          <div class="iaps-desc">${p.desc || ''}</div>
          <div class="iaps-price">${this.priceText(p)}</div>
          <div class="iaps-row">
            <button class="btn btn-secondary iaps-cancel">Huỷ</button>
            <button class="btn btn-primary iaps-buy">MUA</button>
          </div>
          <div class="iaps-note">Bản web không tính tiền — cấp quà để test luồng store.</div>
        </div>`;
      document.body.appendChild(ov);
      requestAnimationFrame(() => ov.classList.add('show'));
      const done = (v) => { ov.classList.remove('show'); setTimeout(() => ov.remove(), 200); resolve(v); };
      ov.querySelector('.iaps-cancel').onclick = () => done(false);
      ov.querySelector('.iaps-buy').onclick = () => done(true);
      ov.addEventListener('click', (e) => { if (e.target === ov) done(false); });
    });
  },
};
