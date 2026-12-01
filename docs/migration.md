# Keep existing progress

## Installing the 2.1 test APK beside an older app

1. Keep the existing app installed with its data intact. Open its settings and tap **کپی کد وضعیت من** (copy my status code). Save your own CD3 code in a private note. The code includes your display name and watched films. Your friend's code represents their list.
2. Install the 2.1 test APK and stay signed out. Open the gear, expand **بازیابی تیک‌های شخصی نسخهٔ قبلی** (recover personal marks), paste your code and tap **افزودن به تماشاشده‌های من**. Check the name and count before confirming. This adds known film IDs to the local watched list. Repeating it preserves existing marks.
3. Compare the watched list and journey progress on both installations. The previous app's code carries watched films only. Keep the original app for its calendar and settings. To reproduce that calendar in a separate package, copy its start date, interval and any custom dates from the old calendar. A new APK cannot read another package's private storage.
4. To use these marks online, sign in to your own account, then tap **کپی تیک‌های شخصی این گوشی**. Check the count and confirm. This is a one-time copy per account and installation. The app leaves the local list in place, keeps existing account decisions (including explicit unwatches), and queues the copy if offline. Check both the account and the original local list before retiring an older installation.

## Updating the same installation

A compatible signed update with the same package and WebView origin retains local storage. Existing guest watches, calendar, overrides, undo pointer, manual friend snapshot, metadata and preferences keep their existing keys. The first sign-in opens the account's own library. Signing out returns to the guest library. Legacy online room caches, if present, remain intact. While signed out, the recovery section lists any cached member lists by name and count. Select your own list, confirm, then follow step 4 above. A cache can contain only the last state that device received.

The 2.1 test ID is `app.cannesduo.test.v21`. The verified test had ID `app.cannesduo.test`; the original release had ID `app.cannesduo`. Each test build uses a fresh disposable signing certificate. A different certificate prevents an in-place update with the same ID. Preserve the existing installation if Android reports a signing conflict.

## How offline changes are resolved

An account edit is stored on the device before the app shows the new mark. The app checks for changes on launch, on reconnect, on return to the foreground and about every 12 seconds while visible. A closed Android app synchronizes on its next online launch. An expired session may require signing in again; signing back into the same project and account reopens its queue. Signing into a different account opens a separate queue.

Each film has a server revision for each user. Undo and unwatch record a new revision. If two devices change the same account's film from the same revision, the server accepts the first change. A stale replay cannot overwrite it. The app displays a conflict notice when the saved server status differs from the attempted change. You can mark the film again after seeing that status. The two partners' own decisions never compete.

Signing out hides the account's cached data and keeps pending changes on the device for its next login. Offline copies live in the app's private device storage. Use the phone's screen lock on a shared device. Account creation, password recovery, joining a club and the first download for a new device require a connection. Calendar dates and OMDb settings remain device-local.
