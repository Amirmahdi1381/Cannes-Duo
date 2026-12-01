# Cannes Duo — recovered v2.0 baseline

Recovered verbatim from the assets directory of Cannes-Duo-2.0-Android16(1).apk. This repository contains the web frontend, not the original Android/Gradle project or the signing key.

## Local preview (Windows)
From this folder, run `py -m http.server 8000` (Python required), or `python -m http.server 8000`, then visit http://localhost:8000. The core film journey works without account setup. Preview has separate local storage from the installed APK. Do not uninstall the installed application.

## Baseline checks
With Node.js installed, run `node tests/baseline.cjs`. Checks original asset hashes, JavaScript syntax, catalog count, IDs and first film of each included year. Hash checks are for the unmodified recovery baseline only; adjust the tests deliberately when making approved changes.

## Recovered Android facts
- Application ID `app.cannesduo`; versionName 2.0, versionCode 20, minSdk 26, targetSdk 36.
- Native DEX references a minimal Android WebView Activity loading `file:///android_asset/index.html`.
- Original Gradle files, Java source, SDK build environment and private signing key were not recovered. A new wrapper must be implemented and tested; using the same package ID alone is not enough for an in-place update. Keep the installed APK and its data until a safe migration or a matching signing key is established.
- Supabase config fields are empty. Existing frontend contains optional anonymous authentication, room creation/join RPCs, watched status and realtime sync code. Database schema, policies and project settings were not recovered; cloud functionality is unverified. OMDb key is entered by the user at runtime. Never commit privileged keys or signing credentials.

## Catalog
197 records; 195 selected for the chronological journey; 1990–2026 with no 2020 entries. This is the recovered catalog, not a new factual verification of the Cannes selections.

## ساخت APK اندروید

روی Linux x86_64 با Temurin JDK 21.0.7+6، Node.js 22.14.0، Python 3، Bash، curl و unzip اجرا کنید. ابزارهای رسمی SDK مستقیماً فراخوانی می‌شوند. اسکریپت راه‌اندازی، پلتفرم ۳۶ و ابزار ساخت 36.0.0 را پس از تطبیق SHA-256 در پوشهٔ تعیین‌شده نصب می‌کند. یک پوشهٔ اختصاصی برای این SDK انتخاب کنید.

```sh
export ANDROID_HOME="$PWD/build/sdk"
android/setup-sdk.sh
android/build.sh test
android/build.sh unsigned
```

خروجی آزمایشی `build/cannes-duo-test.apk` با شناسهٔ `app.cannesduo.test` کنار نسخهٔ اصلی نصب می‌شود و فضای دادهٔ مستقلی دارد. هر ساخت آزمایشی کلید موقت تازه‌ای دارد. برای آزمون‌های تکراری از شبیه‌ساز یک‌بارمصرف استفاده کنید. خروجی `build/cannes-duo-unsigned.apk` شناسهٔ اصلی، نسخهٔ نمایشی 2.0 و کد نسخهٔ ۲۱ دارد و به امضای انتشار نیاز دارد. CI کلید انتشار دریافت نمی‌کند. در push و pull request آزمون‌های پایه، هش تمام دارایی‌های بسته‌بندی‌شده، اطلاعات مانیفست، تراز APK، امضای نسخهٔ آزمایشی و تکرارپذیری بایتی نسخهٔ بدون امضا بررسی می‌شوند. پس از اجرای رابط فارسی روی شبیه‌ساز API 36، هر دو APK در بخش Artifacts همان اجرای Actions قرار می‌گیرند.

### سازگاری به‌روزرسانی و داده‌ها

فایل مرجع و کلید خصوصی در مخزن موجود نیستند. برای مقایسه در محیط محلی امن، ابتدا SHA-256 فایل اصلی را با `source_apk_sha256` در `recovery-manifest.json` تطبیق دهید. با ابزارهای نصب‌شده دستورات زیر را روی فایل اصلی و سپس روی نامزد انتشارِ امضاشده اجرا کنید.

```sh
sha256sum "$APK"
"$ANDROID_HOME/build-tools/36.0.0/aapt" dump badging "$APK"
"$ANDROID_HOME/build-tools/36.0.0/apksigner" verify --verbose --print-certs "$APK"
```

شناسه باید یکسان، کد نسخهٔ جدید بالاتر و گواهی امضاکننده یکسان یا زنجیرهٔ تعویض کلید معتبر باشد. پیش از انتشار، روی دستگاه آزمایشی با نصب اصلی و دادهٔ نمونه، پیشرفت، فهرست دیده‌ها و تقویم را ثبت کنید. سپس با `adb install -r` روی همان نصب آزمایشی به‌روزرسانی کنید و داده‌ها، ترتیب فیلم‌ها، ثبت تماشا و بازگردانی را پس از بستن و بازکردن برنامه بررسی کنید. نشانی WebView همان `file:///android_asset/index.html` است و DOM storage فعال است. این کار برای دسترسی به داده‌های قدیمی ضروری است، اما آزمون ارتقای واقعی همچنان لازم است. روی دستگاه کاربر برنامهٔ اصلی را حذف یا داده‌های آن را پاک نکنید. اگر کلید سازگار پیدا نشود، انتقال پیشرفت به بسته‌ای دیگر به مسیر مجزای خروجی و بازیابی داده و آزمون آن نیاز دارد. همگام‌سازی ابری بازیابی‌شده پشتوانهٔ تأییدشده‌ای برای انتقال نیست.
