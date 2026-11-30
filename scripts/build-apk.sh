#!/usr/bin/env bash
# Builds the release APK into dist/fit-track-<version>.apk.
# Signs it with the key named in ~/.gradle/gradle.properties (FITTRACK_UPLOAD_* properties).
# Without those properties it refuses to build, unless FITTRACK_ALLOW_DEBUG_SIGNING=1 is set:
# then the APK carries the debug signature (fine for the emulator, never for the phone).
# Prints the signer's certificate DN and SHA-256 digest as the last lines.
#
# FITTRACK_ARCHS chooses the CPU architectures (default: arm64-v8a, what current phones use).
set -euo pipefail
cd "$(dirname "$0")/.."

if ! grep -qs '^FITTRACK_UPLOAD_STORE_FILE=' "$HOME/.gradle/gradle.properties"; then
  if [ "${FITTRACK_ALLOW_DEBUG_SIGNING:-}" != "1" ]; then
    cat >&2 <<'MESSAGE'
No release key: ~/.gradle/gradle.properties has no FITTRACK_UPLOAD_STORE_FILE.
An APK signed with the debug key cannot update an app signed with the release key (or the
reverse), and uninstalling the app to get around that erases all its data.
Configure the release key (see "Building the APK" in README.md), or set
FITTRACK_ALLOW_DEBUG_SIGNING=1 to build a debug-signed APK on purpose (for the emulator).
MESSAGE
    exit 1
  fi
  echo "FITTRACK_ALLOW_DEBUG_SIGNING=1: the APK will carry the debug signature." >&2
fi

bash scripts/check-env.sh

# Finds apksigner before the long build, so a missing tool fails fast.
: "${ANDROID_HOME:?ANDROID_HOME is not set; run scripts/check-env.sh}"
build_tools=$(ls -1 "$ANDROID_HOME/build-tools" 2>/dev/null | sort -V | tail -n 1 || true)
apksigner="$ANDROID_HOME/build-tools/$build_tools/apksigner"
if [ -z "$build_tools" ] || [ ! -x "$apksigner" ]; then
  echo "apksigner not found in $ANDROID_HOME/build-tools; install build-tools with sdkmanager." >&2
  exit 1
fi

pnpm install --frozen-lockfile
pnpm exec expo prebuild --platform android --clean --no-install

version=$(node -p "require('./app.json').expo.version")
archs=${FITTRACK_ARCHS:-arm64-v8a}

# Conservative memory settings: the native build is the heaviest step on a 16 GB machine.
(
  cd android
  ./gradlew app:assembleRelease \
    -PreactNativeArchitectures="$archs" \
    --max-workers=4 \
    -Dorg.gradle.jvmargs="-Xmx4g -XX:MaxMetaspaceSize=1g"
)

mkdir -p dist
apk="dist/fit-track-${version}.apk"
cp android/app/build/outputs/apk/release/app-release.apk "$apk"
echo "Built $apk"

certs=$("$apksigner" verify --print-certs "$apk")
echo "Signed with:"
printf '%s\n' "$certs" | grep -E 'certificate (DN|SHA-256 digest):'
