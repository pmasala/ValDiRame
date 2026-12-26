#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
tempdir=$(mktemp -d)
trap 'rm -rf "$tempdir"' EXIT
compiler="${ZIG:-zig}"
"$compiler" c++ -std=c++17 -target wasm32-wasi -fno-exceptions -fno-rtti -O3 \
 -Iinclude/engine3d -I../include/engine3d -I../next/include/engine3d -I../studio/include/engine3d \
 -c bridge/library.cpp -o "$tempdir/lib.o"
"$compiler" cc -target wasm32-wasi -mexec-model=reactor -O3 -Wl,--strip-all "$tempdir/lib.o" -o "$tempdir/lib.wasm"
install -m 644 "$tempdir/lib.wasm" web/motion.wasm
