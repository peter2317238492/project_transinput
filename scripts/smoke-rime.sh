#!/usr/bin/env bash
# Ubuntu: apt-get install g++ librime-dev
set -euo pipefail
cd "$(dirname "$0")/.."
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT

mkdir -p "$work/shared/build" "$work/user/build"
cp rime/transinput_{zh,ja}.{schema,dict}.yaml "$work/user/"
cat > "$work/shared/default.yaml" <<'YAML'
config_version: "1.0"
schema_list:
  - schema: transinput_zh
  - schema: transinput_ja
YAML

g++ -std=c++17 scripts/smoke-rime.cc -lrime -o "$work/smoke"
"$work/smoke" "$work/shared" "$work/user"
