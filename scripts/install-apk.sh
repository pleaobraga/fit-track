#!/usr/bin/env bash
# Installs the newest APK in dist/ on a phone over wireless debugging and opens the app.
# Usage: install-apk.sh <ip:port>   (the address shown under "Wireless debugging" on the phone)
set -euo pipefail
cd "$(dirname "$0")/.."

target=${1:?usage: install-apk.sh <ip:port>}

apk=$(ls -t dist/fit-track-*.apk 2>/dev/null | head -n 1 || true)
if [ -z "$apk" ]; then
  echo "No APK in dist/. Run scripts/build-apk.sh first." >&2
  exit 1
fi

adb connect "$target"
adb -s "$target" install -r "$apk"
adb -s "$target" shell monkey -p io.github.pleaobraga.fittrack -c android.intent.category.LAUNCHER 1 >/dev/null
echo "Installed $apk on $target"
