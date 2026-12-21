#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p docs build
# Only template code is used. Link the object against WASI libm without C++ threads.
"${ZIG:-zig}" c++ -std=c++17 -target wasm32-wasi -fno-exceptions -fno-rtti \
  -ISource/ValDiRame/Private -O3 -c Web/ford.cpp -o build/ford.o
"${ZIG:-zig}" cc -target wasm32-wasi -mexec-model=reactor -O3 -Wl,--strip-all \
  build/ford.o -o docs/ford.wasm
chmod 644 docs/ford.wasm
