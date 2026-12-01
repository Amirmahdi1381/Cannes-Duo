# Development and verification

## Application and database

The app bundles the browser distribution of `@supabase/supabase-js` 2.108.2 from npm with its MIT license. Authentication uses Supabase Auth. The username login Edge Function resolves a private recovery email server-side and submits the supplied password to Auth. It returns session tokens over HTTPS only on successful login. Session storage is scoped to the Supabase project. The publishable key is the only project key accepted by the phone.

The SQL migration creates four RLS-protected tables. A user can read their profile and watched records, their current pair and its partner's profile and watched records. Clients have no direct table write grants. The pairing and watch functions validate the caller against `auth.uid()`, use fixed empty search paths and grant execution to authenticated users. PostgreSQL serializes invitation claims and enforces the two-person limit. The snapshot function reads with invoker rights. The private email lookup is executable by the server's service role.

IndexedDB transactions store the last snapshot, pending edits and the in-flight batch together per project and account. A retry reuses the same operation ID and base revision. Shared progress counts the intersection of watched journey IDs. Local calendar dates, manual friend codes, OMDb credentials and metadata are outside the sync payload. The hosted service worker caches an explicit list of public application assets. Android packages those assets directly.

## Automated tests

Install Node.js 22.14 or later and run the following from the repository root.

```sh
npm ci
npm test
```

The baseline suite checks recovered catalog and icon hashes, the ordered digest of the 195 journey IDs, equality with all SQL film IDs, syntax and the bundled SDK digest. Sync tests cover a lost acknowledgement, rapid edits, a stale offline write, merge-only migration and account changes.

The service and two-browser tests require Docker, Supabase CLI 2.75.0 and Chromium. Run them on a disposable local stack. The tests create random accounts and use its local test mailbox. They target loopback ports 54321 and 54324 only.

```sh
supabase start -x realtime,storage-api,imgproxy,postgres-meta,studio,logflare,vector,supavisor > /dev/null
export CANNES_TEST_PUBLIC_KEY
CANNES_TEST_PUBLIC_KEY=$(supabase status -o json | node -p "JSON.parse(require('fs').readFileSync(0)).PUBLISHABLE_KEY")
npm run test:online
CHROMIUM=/usr/bin/chromium npm run test:browser
supabase stop
```

Set `CHROMIUM` to your installed Chrome/Chromium executable. The integration suite exercises confirmation, recovery, username login, simultaneous invite claims, outsider isolation, write ownership, retries and unpairing. The browser suite uses the Persian UI, two isolated profiles, a real local database, an offline reload and automatic reconnection.

## Build Android APKs

Use Linux x86_64, Temurin JDK 21.0.7+6, Node.js 22.14, Python 3, Bash, curl and unzip. Put the JDK's bin directory on PATH. The SDK setup downloads Android platform 36 and build-tools 36.0.0 and verifies their SHA-256 digests.

```sh
export ANDROID_HOME="$PWD/build/sdk"
android/setup-sdk.sh
android/build.sh test
android/build.sh unsigned
```

The signed, installable test output is `build/cannes-duo-test.apk`. Its ID is `app.cannesduo.test.v21`. The unsigned candidate is `build/cannes-duo-unsigned.apk`, with ID `app.cannesduo`. Both report version 2.1, code 22, minimum API 26 and target API 36. Test signing uses a fresh temporary private key and random password. The build verifies the packaged assets, alignment, manifest and test signature. CI also rebuilds the unsigned package twice to compare bytes, boots the test UI on an API 36 emulator, and uploads the APKs as workflow artifacts.

The APK can be configured from the settings screen. For a build dedicated to one hosted project, set the project URL and publishable key in `config.js` before building. Keep privileged keys, account credentials and signing files outside the repository and APK.

## Check a prospective production update

Keep the original APK and signing material under the owner's control. Match the original APK's SHA-256 to `source_apk_sha256` in `recovery-manifest.json`. Run these locally for both the original and a separately release-signed candidate.

```sh
sha256sum "$APK"
"$ANDROID_HOME/build-tools/36.0.0/aapt" dump badging "$APK"
"$ANDROID_HOME/build-tools/36.0.0/apksigner" verify --verbose --print-certs "$APK"
```

An in-place update requires the same package, a higher version code and a compatible signing certificate or approved signing lineage. On a disposable device, record sample watches, undo and dates from the old installation, install the signed update with `adb install -r`, then verify those values after restarting the app. A successful install of the side-by-side test APK verifies a different operation.
