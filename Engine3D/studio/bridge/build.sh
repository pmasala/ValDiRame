#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
"${ZIG:-zig}" c++ -std=c++17 -target wasm32-wasi -fno-exceptions -fno-rtti -Iinclude/engine3d -I../include/engine3d -I../next/include/engine3d -O3 -c bridge/studio.cpp -o "$tmp/bridge.o"
"${ZIG:-zig}" cc -target wasm32-wasi -mexec-model=reactor -O3 -Wl,--strip-all "$tmp/bridge.o" -o "$tmp/studio.wasm"
install -m 644 "$tmp/studio.wasm" web/studio.wasm
