// locales.js — DANH BẠ NGÔN NGỮ (nguồn chân lý duy nhất cho tập locale game hỗ trợ).
//
// Triết lý: hỗ trợ GẦN NHƯ MỌI ngôn ngữ phổ biến — nhưng CHỈ chữ viết trái-sang-phải (LTR).
// Các ngôn ngữ RTL (Arabic, Hebrew, Persian, Urdu…) bị LOẠI có chủ đích: chưa có hạ tầng RTL
// (mirror layout / bidi) nên thêm vào sẽ vỡ giao diện. resolveLocale() ánh xạ chúng → DEFAULT.
// Muốn mở RTL sau này: xem references/languages.md ("Thêm RTL").
//
// Mỗi entry: { code, name (tên tiếng Anh), native (tên bản ngữ — HIỂN THỊ trong menu) }.
// code theo BCP-47. Chuỗi dịch nằm ở strings/<code>.json (nạp lười qua i18n.js).

export const DEFAULT_LOCALE = 'en';

// Tập locale hỗ trợ. native = cái người chơi thấy trong Settings (luôn viết bằng chính ngôn ngữ đó).
export const LOCALES = [
  { code: 'en',      name: 'English',              native: 'English' },
  { code: 'vi',      name: 'Vietnamese',           native: 'Tiếng Việt' },
  { code: 'zh-Hans', name: 'Chinese (Simplified)', native: '简体中文' },
  { code: 'zh-Hant', name: 'Chinese (Traditional)',native: '繁體中文' },
  { code: 'ja',      name: 'Japanese',             native: '日本語' },
  { code: 'ko',      name: 'Korean',               native: '한국어' },
  { code: 'th',      name: 'Thai',                 native: 'ไทย' },
  { code: 'id',      name: 'Indonesian',           native: 'Bahasa Indonesia' },
  { code: 'ms',      name: 'Malay',                native: 'Bahasa Melayu' },
  { code: 'fil',     name: 'Filipino',             native: 'Filipino' },
  { code: 'hi',      name: 'Hindi',                native: 'हिन्दी' },
  { code: 'bn',      name: 'Bengali',              native: 'বাংলা' },
  { code: 'ta',      name: 'Tamil',                native: 'தமிழ்' },
  { code: 'te',      name: 'Telugu',               native: 'తెలుగు' },
  { code: 'mr',      name: 'Marathi',              native: 'मराठी' },
  { code: 'gu',      name: 'Gujarati',             native: 'ગુજરાતી' },
  { code: 'kn',      name: 'Kannada',              native: 'ಕನ್ನಡ' },
  { code: 'ml',      name: 'Malayalam',            native: 'മലയാളം' },
  { code: 'pa',      name: 'Punjabi',              native: 'ਪੰਜਾਬੀ' },
  { code: 'es',      name: 'Spanish (Spain)',      native: 'Español (España)' },
  { code: 'es-419',  name: 'Spanish (Latin America)', native: 'Español (Latinoamérica)' },
  { code: 'pt',      name: 'Portuguese (Portugal)',native: 'Português (Portugal)' },
  { code: 'pt-BR',   name: 'Portuguese (Brazil)',  native: 'Português (Brasil)' },
  { code: 'fr',      name: 'French',               native: 'Français' },
  { code: 'de',      name: 'German',               native: 'Deutsch' },
  { code: 'it',      name: 'Italian',              native: 'Italiano' },
  { code: 'nl',      name: 'Dutch',                native: 'Nederlands' },
  { code: 'pl',      name: 'Polish',               native: 'Polski' },
  { code: 'uk',      name: 'Ukrainian',            native: 'Українська' },
  { code: 'ru',      name: 'Russian',              native: 'Русский' },
  { code: 'tr',      name: 'Turkish',              native: 'Türkçe' },
  { code: 'ro',      name: 'Romanian',             native: 'Română' },
  { code: 'cs',      name: 'Czech',                native: 'Čeština' },
  { code: 'sk',      name: 'Slovak',               native: 'Slovenčina' },
  { code: 'hu',      name: 'Hungarian',            native: 'Magyar' },
  { code: 'el',      name: 'Greek',                native: 'Ελληνικά' },
  { code: 'bg',      name: 'Bulgarian',            native: 'Български' },
  { code: 'sr',      name: 'Serbian',              native: 'Српски' },
  { code: 'hr',      name: 'Croatian',             native: 'Hrvatski' },
  { code: 'sv',      name: 'Swedish',              native: 'Svenska' },
  { code: 'da',      name: 'Danish',               native: 'Dansk' },
  { code: 'fi',      name: 'Finnish',              native: 'Suomi' },
  { code: 'nb',      name: 'Norwegian',            native: 'Norsk' },
  { code: 'ca',      name: 'Catalan',              native: 'Català' },
  { code: 'af',      name: 'Afrikaans',            native: 'Afrikaans' },
  { code: 'sw',      name: 'Swahili',              native: 'Kiswahili' },
];

// Tra cứu nhanh code → entry (và lowercase → entry để khớp không phân biệt hoa thường).
const BY_CODE = new Map(LOCALES.map((l) => [l.code.toLowerCase(), l]));

export const isSupported = (code) => BY_CODE.has(String(code || '').toLowerCase());
export const localeMeta = (code) => BY_CODE.get(String(code || '').toLowerCase()) || null;

// Ngôn ngữ RTL — LOẠI có chủ đích (chưa hỗ trợ bidi/mirror). Khớp → trả null → rơi về DEFAULT.
const RTL_LANGS = new Set(['ar', 'he', 'iw', 'fa', 'ur', 'ps', 'sd', 'ug', 'yi', 'dv']);

// Ánh xạ region/script đặc biệt cho tiếng Trung / Bồ Đào Nha / Tây Ban Nha.
const ES_419 = new Set(['mx','ar','co','cl','pe','ve','ec','gt','cu','bo','do','hn','py','sv','ni','cr','pa','uy','419']);

// resolveLocale(tag) — ánh xạ MỘT thẻ BCP-47 bất kỳ (vd 'en-GB', 'zh-CN', 'pt_BR', 'es-MX')
// về code hỗ trợ gần nhất, hoặc null nếu không có (gọi sẽ rơi về DEFAULT_LOCALE).
// Thứ tự: khớp đúng → khớp script/region đặc biệt → khớp theo subtag ngôn ngữ → null.
export function resolveLocale(tag) {
  if (!tag) return null;
  const raw = String(tag).replace(/_/g, '-').trim();
  const lower = raw.toLowerCase();

  // 1) khớp đúng (sau khi chuẩn hoá hoa thường)
  if (BY_CODE.has(lower)) return BY_CODE.get(lower).code;

  const parts = lower.split('-');
  const lang = parts[0];
  if (!lang) return null;

  // 2) chặn RTL sớm → rơi về default
  if (RTL_LANGS.has(lang)) return null;

  // 3) ánh xạ đặc biệt theo script/region
  if (lang === 'zh') {
    const hasHant = lower.includes('hant') || ['tw', 'hk', 'mo'].includes(parts[parts.length - 1]);
    return hasHant ? 'zh-Hant' : 'zh-Hans';
  }
  if (lang === 'pt') return parts.includes('br') ? 'pt-BR' : 'pt';
  if (lang === 'es') return ES_419.has(parts[parts.length - 1]) ? 'es-419' : 'es';
  if (lang === 'no' || lang === 'nn') return 'nb';          // Norwegian → Bokmål
  if (lang === 'tl') return 'fil';                          // Tagalog → Filipino
  if (lang === 'in') return 'id';                           // mã cũ ISO của Indonesian

  // 4) khớp theo subtag ngôn ngữ (vd 'en-GB' → 'en', 'de-AT' → 'de')
  if (BY_CODE.has(lang)) return BY_CODE.get(lang).code;

  return null;
}
