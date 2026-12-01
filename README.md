# Cannes Duo 2.1

Cannes Duo is a Persian, right-to-left film journey for two friends. This milestone builds on the physically tested Android wrapper at `build/android-apk` commit `95d897f`. The catalog, icons and editorial content come from the recovered 2.0 APK. The catalog contains 197 films. Its 195-film journey runs from 1990 through 2026 in the verified order, with no 2020 entries.

The journey, calendar, watched list, undo and manual friend codes work on a fresh installation without an account. Optional Supabase accounts add username/password login, email recovery, single-use invitations and automatic synchronization. Each person has their own watched list. Shared journey progress counts films that **both** people have watched, out of the 195 selected films.

- [Set up the two phones and Supabase project](docs/setup.md)
- [Keep or transfer existing device data](docs/migration.md)
- [Run the tests and Android build](docs/development.md)

For a local web preview, run `python3 -m http.server 8000` from the repository directory (on Windows, `py -m http.server 8000`). Open `http://localhost:8000`. The preview uses its own device storage. An Android installation loads the same assets from `file:///android_asset/index.html`. An HTTPS web installation caches the public application files for offline reopening after its first successful load.

## Recovery history

The assets were recovered from `Cannes-Duo-2.0-Android16(1).apk`. The original application had ID `app.cannesduo`, version 2.0, version code 20, minimum SDK 26 and target SDK 36. The original Android project and signing key were unavailable. The verified build branch introduced the wrapper, SDK bootstrap, packaging checks and Android 16 emulator workflow. It used version code 21. The recovered anonymous cloud integration had no verified schema. The 2.1 migration creates dedicated tables for authenticated profiles and pairing.

The original asset digests remain in `recovery-manifest.json`. Catalog equality is an integrity check against the recovered selection. It does not independently verify historical festival facts.
