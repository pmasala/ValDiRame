#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cp -R web tests package.json "$tmp/"
mkdir "$tmp/headers"
cp include/engine3d/*.h "$tmp/headers"
if [[ ! -e "$tmp/headers/Geometry.h" ]];then
 cp ../include/engine3d/Geometry.h ../next/include/engine3d/{Portrait,Acting}.h "$tmp/headers"
fi
cd "$tmp"
for file in headers/*.h;do
 printf '#include "%s"\n' "$file" | c++ -std=c++17 -Wall -Wextra -Werror -x c++ -fsyntax-only -
done
c++ -std=c++17 -Iheaders -Wall -Wextra -Werror -pedantic -O2 tests/core.cpp -o test
./test
node tests/web.mjs
