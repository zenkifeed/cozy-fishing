# Layer 3 — Native ship: Capacitor → Android/iOS → store

Wrap the web game in **Capacitor** (uses SPM on iOS, no CocoaPods) into a native app, then
TestFlight / Play. The full Slapstick walkthrough is bundled at `templates/IOS_BUILD.md` — read it
for the click-by-click; this is the reusable distillation.

## Per-game setup

1. `templates/capacitor.config.json` → repo root. Edit `appId` (reverse-DNS, e.g.
   `com.yourco.yourgame`), `appName`, keep `webDir` pointing at your web folder (`game`).
2. `npx cap add ios` / `npx cap add android` to create the native projects.
3. App icon/splash from a `resources/` source (Slapstick: `tools/gen_app_icon.py` →
   `npm run ios:assets`). Lock orientation + hide status bar in the native config.
4. iOS 15+: if you use Three.js / ES module importmaps, switch imports to **relative paths** (drop
   the importmap) so it runs on iOS 15 WKWebView.

## The sync loop

```bash
npm run cap:sync     # = cap sync + tools/patch-applovin-spm.mjs ; run after every edit to game/
npm run cap:open     # open Xcode / Android Studio
```

Then Archive → Distribute → App Store Connect (iOS), or build a signed AAB (Android). Bump the
build number every upload.

## Hard-won gotchas (bundled fixes)

- **`deviceready` race (the #1 "ads wired but nothing shows").** Cordova plugins clobber globals
  (`window.applovin`, `window.CdvPurchase`) only *after* `deviceready`. `ads.js`/`iap.js` already
  wait for it — never init SDKs at boot.
- **iOS haptics.** `navigator.vibrate` does nothing in iOS WKWebView. Use `@capacitor/haptics`
  (Taptic Engine) with a `navigator.vibrate` fallback for web/Android. (`procedural-audio` /
  `game-ui-ux` wire this.)
- **AppLovin + SPM.** The MAX plugin only declares its SDK via CocoaPods; an SPM project needs
  `tools/patch-applovin-spm.mjs` to inject the official `AppLovin-MAX-Swift-Package` into
  `Package.swift`. It's wired into `cap:sync` **and** CI — keep both.
- **`Info.plist`:** add `NSUserTrackingUsageDescription` (ATT) + the full `SKAdNetworkItems` list
  from your ad network dashboard before release.
- **Store-review IAP pitfalls** (see `monetization.md` → "IAP robustness & store-review prep"):
  auto-renewable subscriptions trip **Apple Guideline 3.1.2** (need Terms/Privacy + auto-renewal
  disclosure on the buy screen) — avoid subs if you can; and add a "show every offer" review toggle so
  reviewers/screenshots see the full catalog past your segmentation gating.

## Xcode Cloud (CI)

- `ci_scripts` must live **next to the project/workspace** (`ios/App/ci_scripts/`), NOT the repo
  root — Xcode Cloud only scans that location. `ci_post_clone.sh` rebuilds `node_modules` +
  `npx cap sync` before SPM resolves.
- Use **`npm ci --omit=dev`** on CI: the `@capacitor/assets` devDep pulls `sharp`, which fails
  `node-gyp` on the Xcode Cloud image and breaks the whole build. CI only needs the runtime plugins.

## Smoke tests (bundled)

`scripts/native/{ads,appsflyer,track}_native_test.mjs` simulate `deviceready` + the plugin bridge
headlessly so you can regression-test the native init ordering without a device. Run them before a
store build.
