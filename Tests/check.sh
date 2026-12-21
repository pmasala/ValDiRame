#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p build
for suite in FordTests MeshTests TrailTests; do
    "${CXX:-c++}" -std=c++17 -O2 -Wall -Wextra -Werror -pedantic \
        -ISource/ValDiRame/Private "Tests/${suite}.cpp" -o "build/${suite}"
    "./build/${suite}"
done
