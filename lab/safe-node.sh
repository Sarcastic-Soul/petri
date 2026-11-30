#!/bin/sh
# Run a lab script that loads third-party site code, under Node's permission model:
# file reads only in this repo, writes only to cache/ and lab/runs/, no child
# processes, workers or addons. Network is on (model calls, recorded site fetches).
ROOT=$(cd "$(dirname "$0")/.." && pwd)
mkdir -p "$ROOT/cache" "$ROOT/lab/runs"
exec node --permission --allow-net \
  --allow-fs-read="$ROOT" --allow-fs-write="$ROOT/cache" --allow-fs-write="$ROOT/lab/runs" \
  "$@"
