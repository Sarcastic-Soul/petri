#!/bin/sh
# Run a lab script that loads third-party site code, under Node's permission model:
# file reads only in this repo, writes only to cache/ and lab/runs/, no child
# processes, workers or addons. Network is on (model calls, recorded site fetches).
ROOT=$(cd "$(dirname "$0")/.." && pwd)
mkdir -p "$ROOT/cache" "$ROOT/lab/runs"
# --allow-net needs Node 25+; older Node has no network gate and allows it anyway.
NET=""
node -e 'process.exit(+process.versions.node.split(".")[0] >= 25 ? 0 : 1)' && NET="--allow-net"
exec node --permission $NET \
  --allow-fs-read="$ROOT" --allow-fs-write="$ROOT/cache" --allow-fs-write="$ROOT/lab/runs" \
  "$@"
