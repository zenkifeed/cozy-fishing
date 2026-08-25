# Languages, locale resolution & coverage

## The supported set (45, all LTR)

`scripts/locales.js` ships 45 left-to-right languages covering the major game markets:

English, Vietnamese, Chinese (Simplified `zh-Hans` / Traditional `zh-Hant`), Japanese, Korean, Thai,
Indonesian, Malay, Filipino, Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam,
Punjabi, Spanish (`es` / Latin America `es-419`), Portuguese (`pt` / Brazil `pt-BR`), French, German,
Italian, Dutch, Polish, Ukrainian, Russian, Turkish, Romanian, Czech, Slovak, Hungarian, Greek,
Bulgarian, Serbian, Croatian, Swedish, Danish, Finnish, Norwegian, Catalan, Afrikaans, Swahili.

Each entry carries its **native name** (what shows in the switcher) and English name. The registry is
the *menu* — you ship `strings/<code>.json` only for the languages you actually translate.

## Why no Arabic / RTL

Arabic, Hebrew, Persian, Urdu (and Pashto, Sindhi, Uyghur, Yiddish, Dhivehi) are **right-to-left**.
Supporting them properly needs bidirectional text handling and a **mirrored layout** (UI flips
horizontally, icons/arrows reverse, progress bars fill the other way) — infrastructure this skill
deliberately does not include. `resolveLocale()` maps any RTL device language to the fallback (`en`)
so the UI never half-breaks.

**Adding RTL later** (if a market demands it): (1) add the locale rows to `LOCALES` and remove the
language from `RTL_LANGS` in `locales.js`; (2) make `I18n.dir` return `'rtl'` for those codes and set
`document.documentElement.dir`; (3) audit the CSS — replace `left/right` with logical properties
(`inline-start/inline-end`, `margin-inline`), mirror directional icons, and test the whole flow. Treat
it as a real layout project, not a config flag.

## BCP-47 resolution (`resolveLocale`)

Maps any device/browser tag to the nearest supported code:

1. **Exact match** (case-insensitive): `pt-BR`, `zh-Hant` → themselves.
2. **RTL guard**: language subtag in the RTL set → `null` (→ fallback `en`).
3. **Script/region special-cases:**
   - `zh-CN`/`zh-SG`/`zh` → `zh-Hans`; `zh-TW`/`zh-HK`/`zh-MO`/`*Hant*` → `zh-Hant`
   - `pt-BR` → `pt-BR`; any other `pt-*` → `pt`
   - `es-MX`/`es-AR`/… (Latin America) → `es-419`; `es`/`es-ES` → `es`
   - `no`/`nn` → `nb` (Norwegian Bokmål); `tl` → `fil`; legacy `in` → `id`
4. **Language-subtag match**: `en-GB` → `en`, `de-AT` → `de`, `fr-CA` → `fr`.
5. No match → `null` → caller uses `DEFAULT_LOCALE` (`en`).

## Plural categories per language (CLDR)

`Intl.PluralRules` picks the category at runtime; your job is to provide the right keys in the string
file. Common cases:

| Categories needed | Languages |
|---|---|
| `other` only | Chinese, Japanese, Korean, Vietnamese, Thai, Indonesian, Malay |
| `one`, `other` | English, German, Dutch, Spanish, Portuguese, Italian, Swedish, Greek, Turkish, Hindi |
| `one`, `few`, `many`, `other` | Russian, Ukrainian, Polish, Serbian, Croatian (Slavic) |
| `one`, `few`, `other` | Czech, Slovak |
| `one`, `two`, `few`, `many`, `other` | (Arabic-style — N/A here) |

If unsure, run `new Intl.PluralRules(code).resolvedOptions().pluralCategories` for the exact list a
language uses. Providing fewer keys is safe — `t()` falls back to `other`, then the key.

## Font / glyph coverage (the silent failure)

A locale only *looks* shipped if the font can draw it. Latin-only webfonts render **tofu (□)** for:

- **CJK** (Chinese/Japanese/Korean) — large glyph sets; use a system CJK stack or a Noto Sans
  CJK subset. Note Simplified vs Traditional and JP vs KR have different glyphs for shared codepoints.
- **Indic** (Hindi/Bengali/Tamil/Telugu/…) — complex shaping (conjuncts, reordering); needs a Noto
  Sans <script> font, not just any Unicode font.
- **Thai** — no spaces between words + above/below vowel marks; needs a Thai-aware font and line
  breaking.
- **Cyrillic / Greek** — many Latin webfonts include these; verify before assuming.

Practical default: a **Noto Sans** family (broadest free coverage) or the platform system font stack,
which on mobile already covers the device's own languages. Test every shipped language visually — a
missing-glyph box is invisible in code review.
