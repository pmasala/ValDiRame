#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cp -R web include tests package.json "$tmp/"
cd "$tmp"
for h in include/engine3d/*.h; do
 printf '#include <%s>\n' "${h#include/}" | "${CXX:-c++}" -std=c++17 -Iinclude -x c++ -fsyntax-only -
done
"${CXX:-c++}" -std=c++17 -Iinclude -pedantic -Wall -Wextra -Werror -O2 tests/rig.cpp -o rig
./rig
node tests/mesh.mjs
node tests/wasm.mjs
