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
