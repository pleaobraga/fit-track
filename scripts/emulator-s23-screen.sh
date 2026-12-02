#!/usr/bin/env bash
# Gives the running emulator the same room for the app as the Samsung S23, so that what
# fits on the emulator fits on the phone.
#
# Measured on the S23 (SM-S911B, Android 17): 1080x2340 at density 480, status bar 98 px,
# three-button navigation bar 144 px. That leaves the app 1080x2098 px = 360 x 699 dp.
#
# The emulator's status bar is taller than the phone's (no option imitates the S23's camera
# hole), so the script makes the screen a little taller to leave the app the same height.
# The settings are kept by the emulator between runs; run this again after wiping or
# recreating the AVD.
#
# Usage: emulator-s23-screen.sh           apply and show what was measured
#        emulator-s23-screen.sh --reset   back to the AVD's own size, density and navigation
set -euo pipefail

serial=${FITTRACK_EMULATOR:-emulator-5554}
case "$serial" in
  emulator-*) ;;
  *)
    echo "Refusing to change the screen of '$serial': this script is for an emulator only." >&2
    exit 1
    ;;
esac

target_width=1080
target_density=480
target_app_height=2098 # the S23's 2340 minus its bars (98 + 144)

a() { timeout 30 adb -s "$serial" shell "$@" | tr -d '\r'; }

# bar_height <statusBars|navigationBars>: the height in px of that system bar.
bar_height() {
  local frame
  frame=$(a "dumpsys window" 2>/dev/null |
    grep -m1 -E "InsetsSource id.*type=$1 " |
    grep -o 'frame=\[[0-9]*,[0-9]*\]\[[0-9]*,[0-9]*\]' || true)
  if [ -z "$frame" ]; then
    echo "Could not read the $1 of $serial." >&2
    exit 1
  fi
  # frame=[left,top][right,bottom]
  local top bottom
  top=$(echo "$frame" | sed -E 's/frame=\[[0-9]*,([0-9]*)\]\[[0-9]*,([0-9]*)\]/\1/')
  bottom=$(echo "$frame" | sed -E 's/frame=\[[0-9]*,([0-9]*)\]\[[0-9]*,([0-9]*)\]/\2/')
  echo $((bottom - top))
}

adb -s "$serial" get-state >/dev/null 2>&1 || {
  echo "The emulator $serial is not running. Start it with scripts/emulator.sh." >&2
  exit 1
}

if [ "${1:-}" = "--reset" ]; then
  a "wm size reset; wm density reset" >/dev/null
  a "cmd overlay disable com.android.internal.systemui.navbar.threebutton" >/dev/null || true
  echo "Back to the AVD's own screen:"
  a "wm size; wm density"
  exit 0
fi

a "wm size reset" >/dev/null
a "wm density $target_density" >/dev/null
a "cmd overlay enable-exclusive --category com.android.internal.systemui.navbar.threebutton" >/dev/null
sleep 4

status=$(bar_height statusBars)
nav=$(bar_height navigationBars)
height=$((target_app_height + status + nav))
a "wm size ${target_width}x${height}" >/dev/null
sleep 3

status=$(bar_height statusBars)
nav=$(bar_height navigationBars)
app_height=$((height - status - nav))

dp() { echo $(($1 * 160 / target_density)); }

echo "Emulator $serial:"
echo "  screen       ${target_width}x${height} px at density $target_density"
echo "  status bar   $status px ($(dp "$status") dp)   navigation bar $nav px ($(dp "$nav") dp)"
echo "  for the app  ${target_width}x${app_height} px = $(dp $target_width) x $(dp $app_height) dp"
echo "  S23          ${target_width}x${target_app_height} px = $(dp $target_width) x $(dp $target_app_height) dp"

if [ "$app_height" -ne "$target_app_height" ]; then
  echo "The room for the app is not the S23's. Check the bars above." >&2
  exit 1
fi
echo "Same room for the app as the S23."
