#!/usr/bin/env bash
# Run only with the disposable probe APK and a fresh emulator.
set -eu
adb install build/cannes-duo-test.apk
adb shell am start -W -n app.cannesduo.test.v21/app.cannesduo.MainActivity
for attempt in {1..35}; do
  adb shell uiautomator dump /sdcard/probe.xml >/dev/null
  result=$(adb shell cat /sdcard/probe.xml | grep -o 'WEBVIEW [^"]*' | head -1 || true)
  case "$result" in
    'WEBVIEW PASS') echo "$result"; exit 0 ;;
    'WEBVIEW FAIL'*) echo "$result"; exit 1 ;;
  esac
  sleep 2
done
echo 'Timed out waiting for packaged WebView' >&2
exit 1
