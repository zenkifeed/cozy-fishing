# Localization workflow

From a game full of hardcoded strings to a clean, translated, QA'd multi-language build.

## 1. Extract — hardcode → key

Every user-facing string moves into `strings/en.json` behind a key; the code calls `I18n.t('key')`.

- **Key naming:** namespace by screen/feature, dot-separated: `menu.play`, `settings.language`,
  `result.newRecord`. Mirrors the FSD slice it belongs to. Keep keys stable — they are the contract
  every language file shares.
- **Find the strings:** grep the UI layer for quoted text and `textContent`/`innerHTML`/`placeholder`
  assignments. For static HTML, swap to `data-i18n="key"` attributes and call `I18n.applyDom()` once
  after `init()` and after every language change.
- **Never concatenate.** `"You earned " + n + " coins"` breaks in languages with different word order
  and plural rules. Use one key with `{count}` and a plural object — see below.
- **Variables, not fragments.** `t('hud.greeting', { name })` → `"Welcome back, {name}!"`. The
  translator controls where `{name}` lands in the sentence.

## 2. Pluralize correctly (don't hand-roll)

`t(key, { count })` selects the CLDR plural category via `Intl.PluralRules`. The string value is an
object keyed by category:

```json
"reward.coins": { "one": "{count} coin", "other": "{count} coins" }
```

Provide only the categories that language uses (`references/languages.md` lists them). English needs
`one` + `other`; Vietnamese/Chinese/Japanese/Korean/Thai need only `other`; Russian/Ukrainian/Polish
need `one`/`few`/`many`/`other`. Missing the matched category falls back to `other`, then the key.

## 3. Translate

Pick one source (the interview asks which):

- **Hand-written** — for the launch language(s) and anything tone-sensitive (store copy, tutorials).
- **Machine-translate then review** — fastest path to coverage. Feed `en.json` to a translation API
  (or Claude) language-by-language, then have a native speaker review UI-critical screens. Keep
  `{vars}` and plural keys intact — instruct the model **not** to translate placeholder names or JSON
  keys, only the values.
- **Vendor / CSV round-trip** — flatten `en.json` to a `key,en,<lang>` CSV for a translation vendor or
  spreadsheet, then import back. A flatten/unflatten step (dotted keys ⇄ nested JSON) makes this a
  mechanical round-trip; plural objects export as `key.one`, `key.other` rows.

**Rule for every path:** `en.json` is the source of truth. Every other file mirrors its key set. A
language file may be *incomplete* — `t()` falls back per-key to the base language, so partial
translations ship safely and you can fill gaps over time.

## 4. QA checklist

- **Missing keys** — diff each language's key set against `en.json`. Any key only in `en` is
  untranslated; any key only in a language is stale. (A tiny node script comparing flattened key sets
  catches both.) At runtime, a missing key renders as the literal key — grep the running game for
  dotted strings.
- **Text overflow** — German/Russian/Finnish run ~30–40% longer than English; CJK much shorter.
  Test the **longest** language against your tightest buttons/labels. `game-ui-ux` label sizing
  applies. Prefer wrapping/auto-shrink over fixed-width buttons.
- **Fonts / glyph coverage** — your UI font must cover the scripts you ship. Latin-only fonts render
  tofu (□) for CJK, Indic, Thai, Cyrillic, Greek. See `references/languages.md` → font coverage.
- **Plurals & formatting** — verify `count` boundaries (0, 1, 2, many) per language; confirm
  `I18n.n()`/`date()`/`currency()` show locale-correct separators (1,000.5 vs 1.000,5) and currency
  symbols.
- **First-launch detect** — simulate a fresh install (clear the `game_locale_v1` localStorage key) on
  devices set to different system languages; confirm the right default loads and persists.
- **Switch persistence** — change language in Settings, fully relaunch, confirm the chosen language
  (not the device language) loads.

## 5. Ship incrementally

The locale registry is the *menu*, not a commitment. Ship `en` + your launch markets first; add
languages by dropping in another `strings/<code>.json` — no code change. The switcher lists whatever
is in `locales.js`; trim that list to only the languages you actually have files for if you don't want
to show untranslated options.
