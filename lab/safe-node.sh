#!/bin/sh
# Run a lab script that loads third-party site code, under Node's permission model:
# file reads only in the folders the lab needs (lab/, fixtures/, cache/, node_modules/
# and package.json; never .env* files or the rest of the repo), writes only to cache/
# and lab/runs/, no child processes, workers or addons. Network is on (model calls,
# recorded site fetches).
#
# API keys: pass --env-file=.env.local (or --env-file-if-exists=...) as the first
# arguments. Node reads that file at start-up, before the permission model applies,
# so the sandbox itself cannot read it. lab/site-host.mjs takeSecrets() then moves
# the keys out of process.env before any site code loads.
ROOT=$(cd "$(dirname "$0")/.." && pwd)
mkdir -p "$ROOT/cache" "$ROOT/lab/runs"
# --allow-net needs Node 25+; older Node has no network gate and allows it anyway.
NET=""
node -e 'process.exit(+process.versions.node.split(".")[0] >= 25 ? 0 : 1)' && NET="--allow-net"
# Site code can read process.env, so drop everything except what the lab uses
# (shell tokens such as GH_TOKEN or AWS_* are not passed on).
for v in $(env | sed -n 's/^\([A-Za-z_][A-Za-z0-9_]*\)=.*/\1/p'); do
  case "$v" in
    PATH|HOME|LANG|LC_*|TERM|TZ|NO_COLOR|FORCE_COLOR|PETRI_*|GEMINI_API_KEY|CLOUDFLARE_API_TOKEN|CLOUDFLARE_ACCOUNT_ID) ;;
    *) unset "$v" 2>/dev/null ;;
  esac
done
exec node --permission $NET \
  --allow-fs-read="$ROOT/lab" --allow-fs-read="$ROOT/fixtures" \
  --allow-fs-read="$ROOT/cache" --allow-fs-read="$ROOT/node_modules" \
  --allow-fs-read="$ROOT/package.json" \
  --allow-fs-write="$ROOT/cache" --allow-fs-write="$ROOT/lab/runs" \
  "$@"
