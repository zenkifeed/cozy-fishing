#!/usr/bin/env node
// patch-applovin-spm.mjs — vá phụ thuộc AppLovin SDK cho bản build iOS (SPM).
//
// LÝ DO: `cordova-plugin-applovin-max` khai báo SDK native CHỈ qua CocoaPods podspec
// (`pod 'AppLovinSDK'`). Dự án này dùng Capacitor 8 + Swift Package Manager (KHÔNG CocoaPods),
// nên `cap sync` sinh ra `CordovaPluginApplovinMax/Package.swift` THIẾU dependency AppLovinSDK
// → file `AppLovinMAX.m` (`#import <AppLovinSDK/AppLovinSDK.h>`) không compile được.
//
// Script này tiêm AppLovin SDK qua SPM package CHÍNH CHỦ vào Package.swift vừa sinh.
// Thư mục `capacitor-cordova-ios-plugins` bị .gitignore + sinh lại mỗi lần sync → PHẢI chạy
// SAU mỗi `cap sync` (đã nối vào `npm run cap:sync` và `ios/App/ci_scripts/ci_post_clone.sh`).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PKG = join(ROOT, 'ios/capacitor-cordova-ios-plugins/sources/CordovaPluginApplovinMax/Package.swift');

// SPM package chính chủ AppLovin (mirror version với podspec của plugin: 13.2.0).
const SPM_URL = 'https://github.com/AppLovin/AppLovin-MAX-Swift-Package.git';
const SPM_NAME = 'AppLovin-MAX-Swift-Package';   // SPM suy ra từ tên repo (bỏ .git)
const SPM_VER = '13.2.0';

if (!existsSync(PKG)) {
  console.log('[patch-applovin-spm] chưa có Package.swift (chạy `cap sync ios` trước) — bỏ qua.');
  process.exit(0);
}
let src = readFileSync(PKG, 'utf8');
if (src.includes(SPM_NAME)) {
  console.log('[patch-applovin-spm] đã vá rồi — bỏ qua.');
  process.exit(0);
}

const before = src;
// 1) thêm vào dependencies cấp package (sau dòng capacitor-swift-pm)
src = src.replace(
  /(\.package\(url: "https:\/\/github\.com\/ionic-team\/capacitor-swift-pm\.git",[^\n]*\))/,
  `$1,\n        .package(url: "${SPM_URL}", from: "${SPM_VER}")`
);
// 2) thêm product AppLovinSDK vào dependencies của target
src = src.replace(
  /(\.product\(name: "Cordova", package: "capacitor-swift-pm"\))/,
  `$1,\n                .product(name: "AppLovinSDK", package: "${SPM_NAME}")`
);

if (src === before) {
  console.error('[patch-applovin-spm] ⚠️ KHÔNG khớp anchor — Package.swift có thể đã đổi format. Cần vá tay AppLovinSDK.');
  process.exit(1);
}
writeFileSync(PKG, src);
console.log('[patch-applovin-spm] ✓ đã tiêm AppLovinSDK (SPM) vào CordovaPluginApplovinMax/Package.swift');
