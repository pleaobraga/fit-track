#!/usr/bin/env bash
# Starts the Android emulator used to check the app without a phone.
# Usage: emulator.sh [avd-name]   (default: fit-track-s23)
# Once it is up, scripts/emulator-s23-screen.sh gives it the same room for the app as the
# S23 (the emulator keeps that between runs; run it again after wiping or recreating the AVD).
set -euo pipefail

avd=${1:-fit-track-s23}
: "${ANDROID_HOME:?ANDROID_HOME is not set; run scripts/check-env.sh}"

emulator_bin="$ANDROID_HOME/emulator/emulator"
if [ ! -x "$emulator_bin" ]; then
  echo "The Android emulator is not installed in $ANDROID_HOME." >&2
  exit 1
fi

# The emulator needs /dev/kvm. `sg kvm` runs it with the kvm group even if this shell
# was opened before the user joined the group.
exec sg kvm -c "\"$emulator_bin\" -avd \"$avd\" -gpu swiftshader_indirect -no-audio -no-metrics"
