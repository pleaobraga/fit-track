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

status=0
output=$(adb -s "$target" install -r "$apk" 2>&1) || status=$?
printf '%s\n' "$output"
if printf '%s\n' "$output" | grep -q 'INSTALL_FAILED_UPDATE_INCOMPATIBLE'; then
  cat >&2 <<MESSAGE

The fit-track app on the phone was signed with a different key than $apk,
so Android refuses to update it. Do NOT uninstall the app to get around this: uninstalling
erases all the training data, and there is no backup. Build the APK with the same key as the
installed app (see "Building the APK" in README.md) and install again.
MESSAGE
  exit 1
fi
if [ "$status" -ne 0 ]; then
  echo "adb install failed (exit code $status)." >&2
  exit "$status"
fi

adb -s "$target" shell monkey -p io.github.pleaobraga.fittrack -c android.intent.category.LAUNCHER 1 >/dev/null
echo "Installed $apk on $target"
