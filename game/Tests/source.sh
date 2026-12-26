#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
"${CXX:-c++}" -std=c++17 -O2 -ISource/ValDiRame/Private Tests/TrailTests.cpp -o "$tmp/paths"
"$tmp/paths"
node Tests/story.mjs
"${ZIG:-zig}" c++ -std=c++17 -target wasm32-wasi -fno-exceptions -fno-rtti \
  -ISource/ValDiRame/Private -O3 -c Web/ford.cpp -o "$tmp/ford.o"
test -s "$tmp/ford.o"
echo "PASS C++17 WebAssembly object, no linked assets"
