# Cannes Duo developer instructions

Preserve the recovered baseline and commit it before changing the code. The app is for two friends. Keep Persian RTL UI, project name, icons, stable film IDs, chronological journey from 1990, Palme d’Or first in each festival year, curated exceptions and editorial explanations. Keep all 197 catalog records and 195 selected journey records unless the user specifically approves catalog changes. Keep watched/unwatched, undo, watched list, planning calendar, and offline core. Never reorder movie IDs without migrating the legacy friend snapshot fingerprint. Preserve existing localStorage data and plan migrations before changing storage/origin.

First audit: inspect existing web source, verify baseline tests, identify bugs, outline a reproducible Android build and signing/data-migration strategy. Do not assume cloud sync works; recover or recreate schema and test row-level access controls. Do not add secrets. Do not change film selections while fixing app code. Separate factual catalog review from development.

Roadmap (incremental PRs with tests):
1. Reproducible Android wrapper and build/test workflow; security audit; identify existing bugs and backup/export/import strategy.
2. Username/password accounts (secure provider-backed authentication, username mapping and recovery), two-person invite membership, database migrations and RLS tests.
3. Online sync of watched flags, individual/shared progress, reliable offline reconciliation and conflict handling.
4. Viewing history and statistics.
5. Scheduled-film reminders and notifications, with permissions and time zone handling.
6. Automatic OMDb metadata refresh, server-side key protection as appropriate, cache and rate limits; never change curated order.
7. APK release/update workflow, version tracking, integrity checking, signature compatibility and user-approved install. Do not claim existing installation can be upgraded without matching signing key.

Report tests actually run, failures, remaining limitations, and security risks. Use small reviewable commits. Never delete existing data or expose credentials.
