#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mode=${1:-test}
case "$mode" in
  test) package=app.cannesduo.test.v21 ;;
  unsigned) package=app.cannesduo ;;
  *) echo 'Usage: android/build.sh [test|unsigned]' >&2; exit 2 ;;
esac
export LC_ALL=C TZ=UTC
bt="${ANDROID_HOME:?}/build-tools/36.0.0"
platform="$ANDROID_HOME/platforms/android-36/android.jar"
node tests/baseline.cjs
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp"/{classes,dex,res/drawable-nodpi,assets/icons,assets/vendor} build
cp index.html manifest.webmanifest styles.css movies.js journey.js app.js config.js sync.js account.js sw.js "$tmp/assets/"
cp vendor/{supabase-2.108.2.js,supabase-LICENSE.txt} "$tmp/assets/vendor/"
cp icons/{icon-192.png,icon-512.png,icon.svg} "$tmp/assets/icons/"
cp icons/icon-512.png "$tmp/res/drawable-nodpi/icon.png"
"$bt/aapt2" compile --dir "$tmp/res" -o "$tmp/resources.zip"
"$bt/aapt2" link -I "$platform" --manifest android/AndroidManifest.xml --rename-manifest-package "$package" \
  -A "$tmp/assets" -o "$tmp/base.apk" "$tmp/resources.zip"
javac --release 8 -encoding UTF-8 -classpath "$platform" -d "$tmp/classes" android/MainActivity.java
"$bt/d8" --min-api 26 --lib "$platform" --output "$tmp/dex" "$tmp"/classes/app/cannesduo/*.class
python3 android/package.py "$tmp"
"$bt/zipalign" -f -p 4 "$tmp/normalized.apk" "$tmp/aligned.apk"
if [[ $mode == test ]]; then
  export CANNES_DISPOSABLE_PASS
  CANNES_DISPOSABLE_PASS=$(python3 -c 'import secrets; print(secrets.token_hex(24))')
  keytool -genkeypair -keystore "$tmp/test.p12" -storepass:env CANNES_DISPOSABLE_PASS -keypass:env CANNES_DISPOSABLE_PASS \
    -alias temporary -dname 'CN=Cannes Duo disposable test' -keyalg RSA -keysize 2048 -validity 30
  "$bt/apksigner" sign --ks "$tmp/test.p12" --ks-pass env:CANNES_DISPOSABLE_PASS --v4-signing-enabled false \
    --out "$tmp/result.apk" "$tmp/aligned.apk"
  "$bt/apksigner" verify "$tmp/result.apk"
else
  cp "$tmp/aligned.apk" "$tmp/result.apk"
fi
"$bt/zipalign" -c 4 "$tmp/result.apk"
"$bt/aapt" dump badging "$tmp/result.apk" > "$tmp/badging"
grep -F "package: name='$package' versionCode='22' versionName='2.1'" "$tmp/badging"
grep -Fx "sdkVersion:'26'" "$tmp/badging"
grep -Fx "targetSdkVersion:'36'" "$tmp/badging"
grep -F "launchable-activity: name='app.cannesduo.MainActivity'" "$tmp/badging"
cp "$tmp/result.apk" "build/cannes-duo-$mode.apk"
