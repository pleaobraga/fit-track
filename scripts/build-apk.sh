#!/usr/bin/env bash
# Builds the release APK into dist/fit-track-<version>.apk.
# Signs it with the key named in ~/.gradle/gradle.properties (FITTRACK_UPLOAD_* properties);
# without those properties the APK carries the debug signature.
#
# FITTRACK_ARCHS chooses the CPU architectures (default: arm64-v8a, what current phones use).
set -euo pipefail
cd "$(dirname "$0")/.."

bash scripts/check-env.sh

if ! grep -qs '^FITTRACK_UPLOAD_STORE_FILE=' "$HOME/.gradle/gradle.properties"; then
  echo "No release key configured: the APK will carry the debug signature." >&2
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
cp android/app/build/outputs/apk/release/app-release.apk "dist/fit-track-${version}.apk"
echo "Built dist/fit-track-${version}.apk"
