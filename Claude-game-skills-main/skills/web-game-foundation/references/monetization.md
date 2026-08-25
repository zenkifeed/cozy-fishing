# Layer 5 — Monetization: ads + IAP + segmentation

Two revenue rails (ads, IAP) that each run **native (real SDK) or web (simulated)** behind one API,
plus player segmentation and limited offers. All rewards are granted through the game's single
`Meta` entry point.

## Bundled files

- `scripts/monetization/monetize.js` → `game/js/monetize.js` — **THE per-game config hub.** Holds:
  - `MAX` — AppLovin `sdkKey` + `adUnits` (rewarded/interstitial ids per platform) + `AD_POLICY`
    (interstitial frequency, rewarded daily caps).
  - `IAP_PRODUCTS` / `IAP_SUBS` — product ids (reverse-DNS, e.g.
    `com.yourco.yourgame.gems.tier1`), `priceUSD`, `grant:{}` each gives, `kind`
    (`consumable`/`nonconsumable`), `tag`.
  - `APPSFLYER` — devKey + appId (shared with tracking layer).
  - **Segmentation** (free → minnow → dolphin → whale) + limited-offer windows. The resolver reads
    player state (`Meta.offerState`) and surfaces only the few offers that fit the player's phase,
    spend tier, and time window (FOMO clock).
- `scripts/monetization/ads.js` → `game/js/ads.js` — AppLovin MAX (rewarded + interstitial), with a
  "remove ads" IAP flag, per-day rewarded caps, and an interstitial frequency cap kept in its own
  `localStorage` (never touches the save).
- `scripts/monetization/iap.js` → `game/js/iap.js` — IAP via `cordova-plugin-purchase` (CdvPurchase)
  or a Capacitor IAP bridge; localized prices; grants through `Meta`; `onGrant` hook for the
  "purchase success — here's what you got" screen.
- `scripts/monetization/pass.js` → `game/js/pass.js` — battle-pass UI (free + premium tracks).
- `scripts/monetization/gen_iap_csv.mjs` → `tools/gen_iap_csv.mjs` — generates the App Store Connect
  IAP **import CSV** from your catalog so you don't hand-enter products.

## Per-game setup

1. Edit `monetize.js`: your `sdkKey`, `adUnits`, `IAP_PRODUCTS` (ids + grants), `APPSFLYER`,
   segmentation tables.
2. `node tools/gen_iap_csv.mjs` → upload the CSV to App Store Connect to create the products.
3. On the AppLovin dashboard: create your ad units, copy ids in; paste the full SKAdNetwork list
   into `Info.plist`.
4. Set `IAP.onGrant` (in UI) to show the purchase-success reward reveal (`game-ui-ux` /
   `social-viral` provide the reveal).

## Always-on value placements (IAA + IAP are never absent)

A casual game should *always* offer the player a way to get more — by watching an ad (IAA) or by
buying (IAP) — at every natural reward/friction moment. The earning path being visible is itself part
of the feel ("there's always something to grab"). Slapstick's standing placements, all fail-safe:

- **Post-win "watch → ×2"** rewarded ad on the result screen (`Ads.rewarded('double_match_coin')`).
- **"Watch → skip" the front chest timer** in the chest queue (`Ads.rewarded('free_skip_box', perDay)`).
- **A daily free-gem / free-chest** rewarded gift with a per-day cap (`rewardedLeft(id, perDay)`).
- **An offer + the shop are one tap from home** — a segmented "deal of the day" surfaces on the home
  rail and the result screen, not buried in a menu.
- **Soften the forced interstitial with a pre-ad gift.** Flash a small reward (~2–3 gems, ~0.5s
  splash) *just before* an interstitial, wired to the ad SDK's **`beforeShow`/"will-display" hook so
  the gift only fires when the ad is actually about to show** — never on a failed load (otherwise
  players farm gems by killing ad loads). Reframes the break as "a gift + a breather", not pure
  friction.

The discipline: at any moment where the player wants more (won a match, waiting on a timer, short on
currency at a buy), there should be **both** a rewarded-ad path *and* a purchase path on screen.

## Rules

- **One door for rewards.** Ads and IAP both grant via `Meta` — no ad/purchase callback mutates the
  save directly. This keeps the economy auditable and the grant logic in one place.
- **Always-on, never-blocking.** Surface a rewarded-ad value path + an offer at every reward/friction
  beat (see above), but every path is **fail-safe**: no SDK / capped for the day / offline / load
  fail → the affordance just hides or toasts a reason, and the game continues. A missing ad must never
  block a reward or a screen. Rewarded caps + interstitial frequency live outside the save.
- **Wait for `deviceready`** before init (both `ads.js` and `iap.js` already do). Verify with
  `scripts/native/ads_native_test.mjs`.
- **Caps live outside the save.** Rewarded daily caps + interstitial frequency are in their own
  `localStorage` key so they can't corrupt or be migrated with the game save.
- **Replace the example ids/keys.** The bundled `monetize.js` carries Slapstick's
  `com.yourco.yourgame.*` product ids and keys — swap them all. Never commit production keys.
- **Web stays playable.** No SDK → simulated flow; the prototype tests the full purchase/ad UX in
  the browser before any native build.

## IAP robustness & store-review prep (hard-won on Slapstick)

- **On native, NEVER fall through to the web-sim grant when the store bridge isn't ready.** The web
  simulator grants purchases for free — fine in a browser, a disaster on device. If `isNative()` and
  the product/store isn't ready, **reject explicitly** (`return { err:'unavailable' }`) instead of
  letting the sim path grant the item. (A real bug: bundles with no live App Store product fell to the
  sim and were handed out free.)
- **Read the localized price from BOTH paths.** Depending on the StoreKit/`CdvPurchase` version and
  product state, the price can be on `product.pricing.price` *or* under
  `offer.pricingPhases[last].price` — check the first, fall back to the second, else `null`. Never
  hardcode a `$x.xx` when a localized price exists.
- **Log which products returned no price.** After `store.initialize()`, collect product ids with no
  price and `console.warn` them with the checklist of usual causes (id typo vs App Store Connect,
  status not "Ready to Submit", agreements/banking incomplete, propagation delay ~hours). Turns a
  silent "offer doesn't show" into a one-line diagnosis.
- **Subscriptions trip Apple Guideline 3.1.2.** An auto-renewable sub *requires* Terms of Use +
  Privacy Policy links + an auto-renewal disclosure **on the purchase screen itself** — a very common
  rejection. If you don't need recurring revenue, prefer consumables/non-consumables (Slapstick
  removed its VIP subscription entirely to dodge this). If you do ship a sub, wire those links on the
  buy screen before submitting.
- **Add a "show every offer" review cheat.** App reviewers (and your own screenshots) need to see the
  whole catalog, but segmentation / FOMO windows / one-time-purchase locks hide most of it. A hidden
  toggle (e.g. 5 taps on the shop header) that **bypasses all offer gating for display only** — without
  granting anything or mutating the save — lets you capture every card in one session.
