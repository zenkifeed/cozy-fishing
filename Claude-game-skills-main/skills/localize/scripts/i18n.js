// i18n.js — TẦNG NGÔN NGỮ TRUNG TÂM (1 cửa cho mọi chuỗi hiển thị + định dạng số/ngày).
//
// LÀM GÌ:
//   • AUTO-DETECT ngôn ngữ thiết bị khi mở game LẦN ĐẦU → đặt làm mặc định + lưu bền.
//   • Cho người chơi ĐỔI TAY trong Settings (I18n.set) → lưu lựa chọn, các lần sau tôn trọng nó.
//   • t(key, params) — tra chuỗi, nội suy {biến}, số nhiều (Intl.PluralRules), chuỗi dự phòng.
//   • Định dạng theo locale: n() số · date() ngày · currency() tiền · relative() thời gian tương đối.
//   • Nạp LƯỜI từng file strings/<code>.json (chỉ tải ngôn ngữ đang dùng + ngôn ngữ gốc).
//
// AN TOÀN: mọi truy cập window/Capacitor/localStorage/fetch đều bọc try/catch → chạy được cả ở
// Node (test) lẫn web, KHÔNG bao giờ ném lỗi chặn boot. Thiếu chuỗi → trả về chính key (lỗi nhìn thấy).
//
// KHÔNG hỗ trợ RTL (xem locales.js) → dir luôn 'ltr'.

import { LOCALES, DEFAULT_LOCALE, resolveLocale, localeMeta } from './locales.js';

const LS_KEY = 'game_locale_v1';   // nơi lưu lựa chọn ngôn ngữ (đổi prefix theo game của bạn)
const BASE = DEFAULT_LOCALE;       // ngôn ngữ gốc = dự phòng cuối cùng (luôn được nạp)

const state = {
  locale: BASE,
  dict: Object.create(null),   // code -> object chuỗi (nested ok)
  loading: Object.create(null),// code -> Promise (chống tải trùng)
  basePath: './strings',       // thư mục chứa <code>.json
  ready: false,
};

const listeners = new Set();
const _intl = new Map();        // cache instance Intl.* (theo locale+loại+opts)

// ---------- TIỆN ÍCH ----------
const safeLS = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
};

// chuỗi dự phòng: 'pt-BR' → ['pt-BR','pt','en'] (loại trùng, luôn kết bằng BASE)
function fallbackChain(code) {
  const out = [];
  const push = (c) => { if (c && !out.includes(c)) out.push(c); };
  push(code);
  if (code.includes('-')) push(code.split('-')[0]);
  push(BASE);
  return out;
}

// tra theo đường dẫn chấm: getPath({menu:{play:'X'}}, 'menu.play') → 'X'
function getPath(obj, key) {
  if (!obj) return undefined;
  if (key in obj) return obj[key];          // cho phép key phẳng có dấu chấm
  let cur = obj;
  for (const part of key.split('.')) {
    if (cur == null || typeof cur !== 'object') return undefined;
    cur = cur[part];
  }
  return cur;
}

function emit() {
  for (const fn of listeners) { try { fn(state.locale); } catch {} }
  // phát event DOM để widget không-import vẫn nghe được
  try { window.dispatchEvent(new CustomEvent('i18n:change', { detail: { locale: state.locale } })); } catch {}
}

// ---------- AUTO-DETECT NGÔN NGỮ THIẾT BỊ ----------
// Native (Capacitor @capacitor/device) trước → Web (navigator.languages) sau.
async function detectDeviceLocale() {
  // 1) Native: Device.getLanguageTag() trả BCP-47 đầy đủ (vd 'pt-BR'); fallback getLanguageCode().
  try {
    const Dev = window?.Capacitor?.Plugins?.Device;
    if (Dev?.getLanguageTag) {
      const { value } = await Dev.getLanguageTag();
      if (value && resolveLocale(value)) return value;
    }
    if (Dev?.getLanguageCode) {
      const { value } = await Dev.getLanguageCode();
      if (value && resolveLocale(value)) return value;
    }
  } catch {}
  // 2) Web: duyệt danh sách ngôn ngữ ưu tiên của trình duyệt, lấy cái ĐẦU TIÊN ánh xạ được.
  try {
    const navs = (navigator.languages && navigator.languages.length)
      ? navigator.languages : [navigator.language].filter(Boolean);
    for (const n of navs) if (resolveLocale(n)) return n;
  } catch {}
  return BASE;
}

// ---------- NẠP FILE NGÔN NGỮ (lười, có cache) ----------
async function load(code) {
  if (state.dict[code]) return state.dict[code];
  if (state.loading[code]) return state.loading[code];
  const p = (async () => {
    try {
      const res = await fetch(`${state.basePath}/${code}.json`, { cache: 'no-cache' });
      if (res.ok) { state.dict[code] = await res.json(); return state.dict[code]; }
    } catch {}
    state.dict[code] = state.dict[code] || {};   // hỏng → rỗng, vẫn rơi về BASE khi tra
    return state.dict[code];
  })();
  state.loading[code] = p;
  return p;
}

// Đăng ký chuỗi đã có sẵn (nếu bạn bundle thẳng, không dùng fetch). dict = { code: {…} }.
function register(dict) { for (const code in dict) state.dict[code] = dict[code]; }

// ---------- INTERPOLATION ----------
// thay {name} bằng params.name. Số → định dạng theo locale (number juice). null/undefined → ''.
function interp(str, params) {
  if (!params || typeof str !== 'string') return str;
  return str.replace(/\{(\w+)\}/g, (m, k) => {
    if (!(k in params)) return m;
    const v = params[k];
    if (v == null) return '';
    return typeof v === 'number' ? I18n.n(v) : String(v);
  });
}

// ---------- API CÔNG KHAI ----------
export const I18n = {
  // init() — GỌI 1 LẦN ở boot, TRƯỚC khi render UI. async (đợi detect native + nạp file).
  async init({ basePath, strings } = {}) {
    if (basePath) state.basePath = basePath;
    if (strings) register(strings);

    await load(BASE);                              // dự phòng gốc luôn sẵn

    const saved = safeLS.get(LS_KEY);
    let code;
    if (saved && resolveLocale(saved)) {
      code = resolveLocale(saved);                 // ĐÃ có lựa chọn → tôn trọng (không auto-detect lại)
    } else {
      // LẦN ĐẦU MỞ GAME: auto-detect ngôn ngữ thiết bị → đặt mặc định → LƯU BỀN.
      code = resolveLocale(await detectDeviceLocale()) || BASE;
      safeLS.set(LS_KEY, code);
    }
    await this.set(code, { persist: false, silent: true });
    state.ready = true;
    emit();
    return this;
  },

  get locale() { return state.locale; },
  get ready() { return state.ready; },
  get dir() { return 'ltr'; },                     // RTL bị loại → luôn LTR
  list() { return LOCALES; },                      // cho widget chọn ngôn ngữ
  meta(code = state.locale) { return localeMeta(code); },

  // set(code) — ĐỔI ngôn ngữ (dùng cho switch tay trong Settings). Mặc định lưu bền lựa chọn.
  async set(code, { persist = true, silent = false } = {}) {
    const resolved = resolveLocale(code) || BASE;
    await load(resolved);
    state.locale = resolved;
    if (persist) safeLS.set(LS_KEY, resolved);
    try { document.documentElement.lang = resolved; } catch {}
    try { document.documentElement.dir = 'ltr'; } catch {}
    if (!silent) emit();
    return resolved;
  },

  // onChange(fn) — đăng ký lắng nghe đổi ngôn ngữ (re-render UI). Trả hàm huỷ đăng ký.
  onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },

  // t(key, params) — tra chuỗi. params.count kích hoạt số nhiều; mọi {biến} được nội suy.
  t(key, params) {
    let val;
    for (const code of fallbackChain(state.locale)) {
      val = getPath(state.dict[code], key);
      if (val != null) break;
    }
    if (val == null) return key;                   // thiếu → trả key (lỗi nhìn thấy, không vỡ UI)

    // số nhiều: val là object { one, other, … } theo phân loại Intl.PluralRules.
    if (val && typeof val === 'object') {
      if (params && 'count' in params) {
        let cat;
        try { cat = new Intl.PluralRules(state.locale).select(Number(params.count)); } catch { cat = 'other'; }
        val = val[cat] ?? val.other ?? val.one ?? key;
      } else {
        val = val.other ?? key;
      }
    }
    return interp(val, params);
  },

  // ---------- ĐỊNH DẠNG THEO LOCALE (Intl, có cache instance) ----------
  _fmt(kind, opts) {
    const ck = kind + '|' + state.locale + '|' + JSON.stringify(opts || {});
    if (_intl.has(ck)) return _intl.get(ck);
    let f;
    try {
      f = kind === 'date' ? new Intl.DateTimeFormat(state.locale, opts)
        : kind === 'rel'  ? new Intl.RelativeTimeFormat(state.locale, opts)
        :                   new Intl.NumberFormat(state.locale, opts);
    } catch { f = null; }
    _intl.set(ck, f);
    return f;
  },
  n(v, opts) { const f = this._fmt('num', opts); return f ? f.format(v) : String(v); },
  currency(v, code, opts) { return this.n(v, { style: 'currency', currency: code, ...opts }); },
  date(v, opts = { dateStyle: 'medium' }) {
    const d = v instanceof Date ? v : new Date(v);
    const f = this._fmt('date', opts); return f ? f.format(d) : String(d);
  },
  relative(v, unit, opts = { numeric: 'auto' }) {
    const f = this._fmt('rel', opts); return f ? f.format(v, unit) : `${v} ${unit}`;
  },

  // ---------- DỊCH DOM TỰ ĐỘNG (tuỳ chọn) ----------
  // Quét [data-i18n] (textContent) và [data-i18n-<attr>] (thuộc tính: placeholder, title, aria-label…).
  // Gọi sau set()/đổi ngôn ngữ để re-render markup tĩnh. JSON params qua [data-i18n-params].
  applyDom(root = document) {
    try {
      root.querySelectorAll('[data-i18n]').forEach((el) => {
        let p; try { p = JSON.parse(el.getAttribute('data-i18n-params') || 'null'); } catch {}
        el.textContent = this.t(el.getAttribute('data-i18n'), p);
      });
      const ATTRS = ['placeholder', 'title', 'aria-label', 'alt', 'value'];
      for (const a of ATTRS) {
        root.querySelectorAll(`[data-i18n-${a}]`).forEach((el) => {
          el.setAttribute(a, this.t(el.getAttribute(`data-i18n-${a}`)));
        });
      }
    } catch {}
  },

  register,
};

export default I18n;
