#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
bash check.sh
for layer in next studio motion; do
 bash "$layer/bridge/build.sh"
 bash "$layer/check.sh"
done
