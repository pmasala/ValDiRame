#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
python3 tests/boundary.py
workspace=$(mktemp -d)
trap 'rm -rf "$workspace"' EXIT
cp -R include tests web "$workspace/"
cd "$workspace"
printf '%s\n' '{"type":"module"}' > package.json
for header in include/engine3d/*.h; do
  printf '#include <%s>\n' "${header#include/}" | "${CXX:-c++}" -std=c++17 -Iinclude -x c++ -fsyntax-only -
done
"${CXX:-c++}" -std=c++17 -O2 -Wall -Wextra -Werror -pedantic -Iinclude tests/smoke.cpp -o smoke
./smoke
node tests/smoke.mjs
# Each forbidden edge must be rejected on a disposable copy.
reject(){
  if python3 tests/boundary.py >error 2>&1 || ! grep -q "$1" error; then
    cat error >&2
    exit 1
  fi
}
echo '#include "../../Web/Companion.h"' > include/engine3d/Leak.h
reject 'external include'
rm include/engine3d/Leak.h
echo "import '../docs/gioco.js'" > web/leak.js
reject 'external code'
echo "document.querySelector('canvas')" > web/leak.js
reject 'external code'
echo 'valley::host();' > web/leak.js
reject 'game symbol'
echo 'PASS rejection of host include, JS import, DOM and game dependency'
