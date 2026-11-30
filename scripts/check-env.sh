#!/usr/bin/env bash
# Checks that the fit-track development environment is complete.
# Prints one "ok" or "MISSING" line per item and exits with 1 if anything is missing.
set -u

missing=0

report() {
  # report <0|1> <description> [detail]
  if [ "$1" -eq 0 ]; then
    printf 'ok       %s\n' "$2"
  else
    printf 'MISSING  %s%s\n' "$2" "${3:+ ($3)}"
    missing=1
  fi
}

# Node 20 or newer
if command -v node >/dev/null 2>&1; then
  node_major=$(node -p 'process.versions.node.split(".")[0]')
  if [ "$node_major" -ge 20 ]; then
    report 0 "Node $(node -v)"
  else
    report 1 "Node 20 or newer" "found $(node -v)"
  fi
else
  report 1 "Node 20 or newer" "node is not on the PATH"
fi

# pnpm
if command -v pnpm >/dev/null 2>&1; then
  report 0 "pnpm $(pnpm -v)"
else
  report 1 "pnpm" "install with: npm install -g pnpm"
fi

# Java 17
if command -v java >/dev/null 2>&1 && java -version 2>&1 | grep -q '"17\.'; then
  report 0 "Java 17"
else
  report 1 "Java 17" "JDK 17 is not on the PATH"
fi

# ANDROID_HOME
if [ -n "${ANDROID_HOME:-}" ] && [ -d "$ANDROID_HOME" ]; then
  report 0 "ANDROID_HOME=$ANDROID_HOME"
else
  report 1 "ANDROID_HOME" "variable is empty or the folder does not exist"
fi

# adb
if command -v adb >/dev/null 2>&1 && adb version >/dev/null 2>&1; then
  report 0 "adb"
else
  report 1 "adb" "platform-tools is not on the PATH"
fi

# SDK packages
installed=""
if command -v sdkmanager >/dev/null 2>&1; then
  installed=$(sdkmanager --list_installed 2>/dev/null || true)
fi

has_package() {
  printf '%s\n' "$installed" | grep -q -- "$1"
}

for package in 'platforms;android-36' 'platform-tools' 'build-tools;36\.'; do
  label=${package//\\/}
  if has_package "$package"; then
    report 0 "SDK: $label"
  else
    report 1 "SDK: $label" "install with sdkmanager"
  fi
done

exit "$missing"
