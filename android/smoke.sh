#!/usr/bin/env bash
# Run only against a disposable emulator with a fresh test installation.
set -euo pipefail
adb install build/cannes-duo-test.apk
adb shell am start -W -n app.cannesduo.test.v21/app.cannesduo.MainActivity
for attempt in {1..20}; do
  adb shell uiautomator dump /sdcard/cannes-ui.xml >/dev/null
  if adb shell cat /sdcard/cannes-ui.xml | grep -F 'مسیر سینمایی ما' >/dev/null; then
    exit 0
  fi
  sleep 2
done
echo 'Persian journey tab did not appear' >&2
exit 1
