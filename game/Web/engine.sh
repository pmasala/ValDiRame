#!/usr/bin/env bash
# Stage only the runtime modules. Never copy tests, tools or sources for WASM.
set -euo pipefail
cd "$(dirname "$0")/.."
python3 ../Engine3D/tests/boundary.py
if [[ ${1:-} == --check ]]; then
  python3 Web/engine_lock.py
  diff -qr ../Engine3D/web docs/engine3d
  exit
fi
mkdir -p docs/engine3d
cp ../Engine3D/web/*.js docs/engine3d/
diff -qr ../Engine3D/web docs/engine3d
