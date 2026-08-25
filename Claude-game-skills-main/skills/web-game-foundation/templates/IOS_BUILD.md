# 📱 Build SLAPSTICK lên iOS / TestFlight

Game web (`game/`) đã được **bọc bằng Capacitor 8** thành app iOS native. Tài liệu này
hướng dẫn từ máy sạch tới khi bản build nằm trên TestFlight.

> Capacitor 8 dùng **Swift Package Manager (SPM)** — **KHÔNG cần CocoaPods**. 🎉

---

## ✅ Đã làm sẵn (commit trong repo)

| Hạng mục | Giá trị |
|---|---|
| `capacitor.config.json` | appId `com.yourco.yourgame`, appName `Slapstick`, webDir `game` |
| Project iOS | `ios/` (Xcode project, SPM, web assets đã copy) |
| App icon + splash | sinh từ `resources/` → `ios/.../Assets.xcassets` (re-gen: `python3 tools/gen_app_icon.py`) |
| Hướng màn hình | khóa **dọc (portrait)**, ẩn status bar |
| Version | `1.0` (build `1`) — iOS 15.0+ |
| Three.js | import đổi sang đường dẫn tương đối (bỏ importmap → chạy iOS 15+, không cần 16.4) |
| Haptic (rung) | plugin `@capacitor/haptics` (Taptic Engine native). `navigator.vibrate` KHÔNG chạy trên iOS WKWebView nên rung đi qua plugin này; tự fallback `navigator.vibrate` trên web/Android. Không cần quyền/entitlement. |
| Quảng cáo + IAP | `cordova-plugin-applovin-max` (AppLovin MAX) + `cordova-plugin-purchase` (IAP) đã cài & sync. ATT + SKAdNetwork trong `Info.plist`. Vá AppLovin SDK vào SPM tự động (`tools/patch-applovin-spm.mjs`). Chi tiết: mục 💰 + `docs/09`. |

## ⚠️ Bạn cần tự chuẩn bị (máy này CHƯA có)

1. **Full Xcode 16+** — cài từ **App Store** (~10GB). Hiện máy chỉ có Command Line Tools.
   Sau khi cài xong, chạy 1 lần:
   ```bash
   sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
   sudo xcodebuild -license accept
   ```
2. **Tài khoản Apple Developer Program** ($99/năm) — đăng ký tại
   <https://developer.apple.com/programs/>. Bắt buộc để ký (sign) và upload TestFlight.

---

## 🚀 Các bước build → TestFlight

### 1. Đồng bộ web → native (chạy lại mỗi khi sửa game trong `game/`)
```bash
npm run cap:sync      # copy game/ vào ios + cập nhật plugin
```

### 2. Mở project trong Xcode
```bash
npm run cap:open      # = npx cap open ios
```

### 3. Cấu hình ký (Signing) — trong Xcode
- Chọn target **App** → tab **Signing & Capabilities**.
- Tick **Automatically manage signing**.
- **Team**: chọn team Apple Developer của bạn (đăng nhập Apple ID trong Xcode → Settings → Accounts nếu chưa).
- **Bundle Identifier** đã là `com.yourco.yourgame`. Nếu ID này đã bị dùng, đổi
  thành ID của bạn ở ĐÂY **và** trong `capacitor.config.json` (`appId`) cho khớp.

### 4. Tạo app trên App Store Connect
- Vào <https://appstoreconnect.apple.com> → **Apps** → **+** → **New App**.
- Platform iOS, chọn đúng **Bundle ID** ở trên, đặt tên, ngôn ngữ, SKU bất kỳ.

### 5. Archive & Upload
- Trong Xcode, thanh thiết bị (cạnh nút Run) chọn **Any iOS Device (arm64)** — KHÔNG phải simulator.
- Menu **Product → Archive**. Đợi build xong → cửa sổ **Organizer** hiện ra.
- Bấm **Distribute App → App Store Connect → Upload** → Next tới hết.

### 6. Bật TestFlight
- Về App Store Connect → app của bạn → tab **TestFlight**.
- Build mới upload sẽ ở trạng thái *Processing* (~5–15 phút). Xong thì:
  - **Internal Testing**: thêm tester (tối đa 100 người trong team) → test ngay, không cần Apple duyệt.
  - **External Testing**: cần Apple review nhẹ lần đầu (thường < 1 ngày).
- Điền **Test Information** (mô tả, email liên hệ) nếu Connect yêu cầu.

---

## 🔁 Vòng lặp cập nhật về sau

1. Sửa code trong `game/`.
2. Tăng build number (mỗi lần upload TestFlight phải khác nhau):
   - Xcode → target App → **General → Identity → Build** (vd `1` → `2`),
   - hoặc đổi `CURRENT_PROJECT_VERSION` trong `ios/App/App.xcodeproj/project.pbxproj`.
3. `npm run cap:sync` → **Product → Archive** → Upload (như trên).

> Đổi icon? Sửa `tools/gen_app_icon.py` → `python3 tools/gen_app_icon.py` →
> `npm run ios:assets` → `npm run cap:sync`.

---

## 🩹 Lỗi thường gặp

- **"Signing requires a development team"** → chưa chọn Team ở bước 3.
- **"No account for team / bundle ID đã tồn tại"** → đổi `appId` sang ID riêng (mục 3).
- **Màn hình trắng trên máy** khi chạy thử bằng dev server cũ → chỉ là cache trình duyệt,
  không ảnh hưởng app native (WKWebView load file mới trong bundle).
- **Build báo cần Xcode mới hơn** → cập nhật Xcode từ App Store (Capacitor 8 cần Xcode 16+).
- **Font/asset không hiện khi offline** → game tải Google Fonts qua mạng ở lần đầu;
  có mạng là ổn. Muốn chắc chắn offline 100% thì nhúng font vào `game/` sau.

## ☁️ Build qua Xcode Cloud (CI)

`node_modules/` và `ios/App/App/public/` đều bị `.gitignore` nên KHÔNG có trên CI.
Script `ios/App/ci_scripts/ci_post_clone.sh` dựng lại chúng ngay sau khi clone
(cài Node qua Homebrew → `npm ci` → `npx cap sync ios`), TRƯỚC khi Xcode Cloud
resolve Swift Package.

> ⚠️ **Vị trí thư mục `ci_scripts` rất quan trọng.** Xcode Cloud chỉ dò thư mục
> `ci_scripts` **nằm cùng cấp với project/workspace** đang build — tức
> `ios/App/ci_scripts/`, KHÔNG phải gốc repo. Để sai chỗ → script không chạy →
> build lỗi `Could not resolve package dependencies: ... node_modules/@capacitor/...
> doesn't exist in file system`.

> ⚠️ **Dùng `npm ci --omit=dev` trên CI.** devDependency `@capacitor/assets` kéo
> theo `sharp` — gói này build native qua `node-gyp` và FAIL trên image Xcode Cloud
> (`npm error gyp ERR! not ok` → `npm ci` exit 1 → `ci_post_clone.sh` failed → SPM
> resolve lỗi). CI chỉ cần plugin Capacitor runtime, nên bỏ devDeps. Tool sinh
> icon/splash (`npm run ios:assets`) vẫn chạy bình thường ở máy local (cài đủ dep).

## 💰 Quảng cáo (AppLovin MAX) + IAP — đã tích hợp

Tầng kiếm tiền có **2 đường chạy**: native (plugin chính chủ) + **web fallback mô phỏng** — web prototype vẫn
test được luồng, app native dùng SDK thật. Key + product id đầy đủ ở **`docs/09-ads-iap-store-setup.md`**.

**Plugin đã cài sẵn** (trong `package.json`) + đã `cap sync`:
- `cordova-plugin-applovin-max@2.1.0` — AppLovin MAX (banner/inter/rewarded), global `window.applovin`.
- `cordova-plugin-purchase@13` — IAP StoreKit, global `window.CdvPurchase`.

```bash
npm install            # cài plugin
npm run cap:sync       # = cap sync ios && node tools/patch-applovin-spm.mjs (tự vá AppLovin SDK vào SPM)
```

- ⚠️ **AppLovin SDK + SPM:** plugin chỉ khai báo SDK qua **CocoaPods**; dự án này dùng **SPM**. Script
  `tools/patch-applovin-spm.mjs` (đã nối vào `cap:sync` **và** `ci_post_clone.sh`) tự tiêm SPM package chính chủ
  `AppLovin-MAX-Swift-Package` (`AppLovinSDK 13.2.0`) vào `Package.swift` sau mỗi sync → **không cần thao tác tay**.
  Lần Archive đầu, Xcode tự resolve package này (cần mạng).
- **Đã thêm vào `Info.plist`:** `NSUserTrackingUsageDescription` (ATT) + `SKAdNetworkItems` (danh sách cơ bản).
- **Trước khi phát hành:** dán **SKAdNetwork list đầy đủ** từ AppLovin dashboard · tạo app trên App Store Connect
  → lấy **Apple ID** điền vào AppLovin → khai báo **product id IAP** (checklist ở `docs/09`).
- Code: `game/js/monetize.js` (key + catalog), `game/js/ads.js`, `game/js/iap.js`. Chưa có SDK → tự chạy mô phỏng.

---

## 🔌 Tham khảo
- Capacitor iOS: <https://capacitorjs.com/docs/ios>
- AppLovin MAX: <https://developers.applovin.com/en/max/>
- cordova-plugin-purchase: <https://github.com/j3k0/cordova-plugin-purchase>
- App Store Connect: <https://appstoreconnect.apple.com>
