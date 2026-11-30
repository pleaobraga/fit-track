#!/usr/bin/env bash
# Confere se o ambiente de desenvolvimento do fit-track está completo.
# Imprime uma linha "ok" ou "FALTA" por item e sai com 1 se algo faltar.
set -u

missing=0

report() {
  # report <0|1> <descrição> [detalhe]
  if [ "$1" -eq 0 ]; then
    printf 'ok     %s\n' "$2"
  else
    printf 'FALTA  %s%s\n' "$2" "${3:+ ($3)}"
    missing=1
  fi
}

# Node 20 ou superior
if command -v node >/dev/null 2>&1; then
  node_major=$(node -p 'process.versions.node.split(".")[0]')
  if [ "$node_major" -ge 20 ]; then
    report 0 "Node $(node -v)"
  else
    report 1 "Node 20 ou superior" "encontrado $(node -v)"
  fi
else
  report 1 "Node 20 ou superior" "node não está no PATH"
fi

# pnpm
if command -v pnpm >/dev/null 2>&1; then
  report 0 "pnpm $(pnpm -v)"
else
  report 1 "pnpm" "instale com: npm install -g pnpm"
fi

# Java 17
if command -v java >/dev/null 2>&1 && java -version 2>&1 | grep -q '"17\.'; then
  report 0 "Java 17"
else
  report 1 "Java 17" "JDK 17 não está no PATH"
fi

# ANDROID_HOME
if [ -n "${ANDROID_HOME:-}" ] && [ -d "$ANDROID_HOME" ]; then
  report 0 "ANDROID_HOME=$ANDROID_HOME"
else
  report 1 "ANDROID_HOME" "variável vazia ou pasta inexistente"
fi

# adb
if command -v adb >/dev/null 2>&1 && adb version >/dev/null 2>&1; then
  report 0 "adb"
else
  report 1 "adb" "platform-tools não está no PATH"
fi

# Pacotes do SDK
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
    report 1 "SDK: $label" "instale com o sdkmanager"
  fi
done

exit "$missing"
