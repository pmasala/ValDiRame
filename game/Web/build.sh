#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ ! -s Web/Trio.bin ]]; then
  echo 'Missing local mesh pack Web/Trio.bin. For the source tests, run bash Tests/source.sh.' >&2
  exit 1
fi
mkdir -p docs build
bash Web/engine.sh
"${ZIG:-zig}" cc -target wasm32-wasi -DTRIO_ASSET_$(sha256sum Web/Trio.bin | cut -c1-16) -c Web/Trio.S -o build/pack.o
# Only template code is used. Link the object against WASI libm without C++ threads.
"${ZIG:-zig}" c++ -std=c++17 -target wasm32-wasi -fno-exceptions -fno-rtti \
  -ISource/ValDiRame/Private -O3 -c Web/ford.cpp -o build/ford.o
"${ZIG:-zig}" cc -target wasm32-wasi -mexec-model=reactor -O3 -Wl,--strip-all \
  build/ford.o build/pack.o -o docs/ford.wasm
chmod 644 docs/ford.wasm
python3 Web/engine_lock.py --record
