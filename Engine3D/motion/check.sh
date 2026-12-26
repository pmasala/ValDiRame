#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cp -R web tests package.json include "$tmp/"
if [[ ! -e include/engine3d/Geometry.h ]];then
 cp ../include/engine3d/Geometry.h ../next/include/engine3d/Acting.h ../studio/include/engine3d/Composition.h "$tmp/include/engine3d/"
fi
cd "$tmp"
for file in include/engine3d/*.h;do
 printf '#include "%s"\n' "$file" | c++ -std=c++17 -Wall -Wextra -Werror -x c++ -fsyntax-only -
done
c++ -std=c++17 -Iinclude/engine3d -Wall -Wextra -Werror -pedantic -O2 tests/core.cpp -o test
./test
node tests/web.mjs
