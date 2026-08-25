---
name: localize
description: >-
  The localization (i18n) layer for a web/mobile game — ship one game in almost every language.
  Gives a no-build vanilla-JS runtime that AUTO-DETECTS the device language on first launch and sets
  it as the default, lets the player MANUALLY SWITCH language from the Settings screen (choice
  persisted), and resolves strings with fallback chains, ICU-style pluralization (Intl.PluralRules),
  {variable} interpolation, and locale-aware number/date/currency/relative-time formatting (Intl.*).
  Bundles a 45-language LTR locale registry (English, Vietnamese, Chinese Simplified/Traditional,
  Japanese, Korean, Spanish, Portuguese-BR, French, German, Hindi, Indonesian, Thai, Russian… —
  Arabic and other right-to-left languages are deliberately excluded), a Settings language-switcher
  widget, and a per-language JSON string format with an extraction/translation/QA workflow. USE
  whenever adding multi-language support, internationalizing a game's UI, detecting device language,
  building a language selector, handling plurals/number formatting across locales, or organizing
  translation files. Lives in the FSD `shared/i18n` slice + a `widgets/lang-switcher`. Pairs with
  web-game-foundation (Capacitor Device plugin, Settings screen), game-ui-ux (Settings screen, font
  coverage), and gdd-builder (which locales to ship). Do NOT use for right-to-left languages (Arabic,
  Hebrew, Persian, Urdu — needs bidi/mirroring not provided here) or for server-side content i18n.
---

# Localize (i18n)

The **language layer** every game string passes through. One game, almost every language: the
runtime picks the **device language on first launch**, the player can **switch by hand in Settings**
afterward, and every visible string — plus numbers, dates, and currency — renders in that locale.

It is **no-build vanilla JS** (matches `web-game-foundation`): native `<script type="module">`,
lazy-loaded per-language JSON, zero dependencies. Everything is wrapped in `try/catch` so it never
blocks boot, on web or native or in Node tests.

## What you get

| Piece | File | Does |
|---|---|---|
| **Runtime** | `scripts/i18n.js` | `init()` (detect + load), `t()` (lookup + plural + interpolate), `set()` (manual switch), `onChange()`, `n/date/currency/relative` formatters, `applyDom()` |
| **Locale registry** | `scripts/locales.js` | 45 LTR languages (native names) + `resolveLocale()` BCP-47 → supported best-match. **Arabic & RTL excluded.** |
| **Settings widget** | `scripts/lang-switcher.js` | `LangSwitcher()` (dropdown) / `LangGrid()` (button grid) — native names, persists choice, re-renders |
| **String files** | `scripts/strings/<code>.json` | per-language nested JSON; `en.json` is the reference, `vi.json` an example |

## The two behaviors the goal demands

1. **Auto-detect on first launch → default.** On the very first run (no saved choice), `init()` reads
   the **device** language — native via Capacitor `@capacitor/device` (`getLanguageTag`), web via
   `navigator.languages` — maps it to the nearest supported locale, sets it as default, and **persists
   it**. Unsupported / RTL device language → falls back to `en`.
2. **Manual switch in Settings, sticky.** `LangSwitcher` calls `I18n.set(code)`, which **persists** the
   choice. On every later launch `init()` sees the saved choice and **respects it** — it does *not*
   auto-detect again. (Clear the save → next launch auto-detects again.)

## Wire it up (3 steps)

```js
// 1) app/boot.js — BEFORE rendering any UI (init is async: awaits native detect + file load)
import { I18n } from '../shared/i18n/i18n.js';
await I18n.init({ basePath: './shared/i18n/strings' });

// 2) anywhere you show text — never hardcode a user-facing string again
el.textContent = I18n.t('menu.play');
el.textContent = I18n.t('reward.coins', { count: 5 });      // plural + number → "You earned 5 coins"
el.textContent = I18n.t('hud.greeting', { name: player });  // interpolation
priceEl.textContent = I18n.currency(0.99, 'USD');           // locale-aware money

// 3) pages/settings — the manual switcher (persists, re-renders)
import { LangSwitcher } from '../../widgets/lang-switcher/lang-switcher.js';
settingsEl.appendChild(LangSwitcher({ onChange: () => rerenderDynamicUI() }));
```

For static markup, tag elements and call `I18n.applyDom()` after each change:
`<button data-i18n="menu.play"></button>` · `<input data-i18n-placeholder="search.hint">`.

## String file format (`strings/<code>.json`)

Nested keys, `{var}` interpolation, plural objects keyed by CLDR category (`one`/`other`/…):

```json
{ "menu": { "play": "Play" },
  "hud":  { "greeting": "Welcome back, {name}!" },
  "reward": { "coins": { "one": "You earned {count} coin",
                          "other": "You earned {count} coins" } } }
```

- **`en.json` is the reference** — every other language mirrors its keys. Missing key → `t()` returns
  the key itself (a *visible* error you can grep for), never a crash.
- Plurals: don't hand-roll `if (n===1)`. Provide the CLDR categories a language needs and let
  `Intl.PluralRules` pick. (Vietnamese/Chinese/Japanese need only `other`; English needs `one`+`other`;
  Russian/Polish need `one`/`few`/`many`/`other`.) See `references/languages.md`.

## Interview first (AskUserQuestion)

When invoked directly (not via `game-builder`), ask:
- **Languages to ship now** (multiSelect) — pull the list from the GDD; default to `en` + the
  player's market. You don't need all 45 on day one — the registry is the *menu*, ship a subset.
- **Translation source** (single) — `Hand-written` · `Machine-translate then review` · `Vendor/CSV import`
- **Switcher style** (single) — `Dropdown (LangSwitcher)` · `Button grid (LangGrid)`

## References

- `references/workflow.md` — extracting hardcoded strings → keys, the translation pipeline
  (machine-translate + review, CSV round-trip), and the QA checklist (missing keys, overflow, fonts).
- `references/languages.md` — the 45-locale set, BCP-47 resolution rules, plural categories per
  language, font/glyph coverage gotchas (CJK, Indic, Thai), and how to add RTL later if you ever must.

## FSD placement

`shared/i18n/` (the runtime + registry + `strings/`) — pure infra, imported downward by every layer.
The switcher is a `widgets/lang-switcher/` mounted on `pages/settings`. No feature slice owns it;
`app/boot` calls `I18n.init()` first so every slice can call `I18n.t()` from the start.

## Pairs with

`web-game-foundation` (Capacitor `@capacitor/device` for native detect; the Settings screen; save
system), `game-ui-ux` (Settings screen layout, button/label sizing for text overflow, font coverage),
`gdd-builder` (decides which markets/locales to ship), `gamefeel-juice` (number juice ↔ `I18n.n()`).

## Do NOT

- Ship **RTL** languages (Arabic, Hebrew, Persian, Urdu) — they need bidi text + mirrored layout this
  skill does not provide. `resolveLocale()` maps them to the fallback on purpose.
- Hardcode plural logic, number/date formatting, or concatenate translated fragments ("You have " +
  n + " coins") — word order differs per language. Use `t()` with `{vars}` and plural objects.
