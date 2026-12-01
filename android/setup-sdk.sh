#!/usr/bin/env bash
set -euo pipefail
: "${ANDROID_HOME:?Set ANDROID_HOME to a writable SDK directory}"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
install_archive() {
  local archive=$1 checksum=$2 folder=$3 destination=$4
  curl -fsSL --retry 3 "https://dl.google.com/android/repository/$archive" -o "$tmp/$archive"
  echo "$checksum  $tmp/$archive" | sha256sum -c -
  unzip -qo "$tmp/$archive" -d "$tmp"
  mkdir -p "$ANDROID_HOME/$destination"
  cp -a "$tmp/$folder/." "$ANDROID_HOME/$destination/"
}
install_archive platform-36_r02.zip 37607369a28c5b640b3a7998868d45898ebcb777565a0e85f9acf36f29631d2e android-36 platforms/android-36
install_archive build-tools_r36_linux.zip 5d9ac77fb6ff43d9da518a337b4fcf8f9097113df531d99ccefe80ef7ce8250b android-16 build-tools/36.0.0
