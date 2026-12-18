#!/usr/bin/env bash
# Runs every README command from a fresh clone, with new keys, the way someone
# who has just downloaded the repo would. Only committed files are in the clone.
# It stops at the first failure. Usage: clean-clone.sh [commit]
set -euo pipefail

repo=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
clone=$(mktemp -d)/arche
git clone -q "$repo" "$clone"
cd "$clone"
git checkout -q "${1:-HEAD}"
echo "clone of $(git rev-parse --short HEAD) in $clone"

run() {
  echo "== $* [${SECONDS}s]"
  "$@"
}

run pnpm install --frozen-lockfile
run pnpm setup:testnet
run pnpm deploy:testnet --fresh
run pnpm demo
run pnpm receipts
run pnpm check:mandates
run pnpm check:approvals
run pnpm check:passkey
run pnpm test
run pnpm typecheck
run pnpm app:build
# Not port 3000, where you may be running the app yourself.
export ARCHE_APP_URL=http://127.0.0.1:3100
(cd app && exec node_modules/.bin/next start --hostname 127.0.0.1 --port 3100) >app.log 2>&1 &
app=$!
trap 'kill "$app" 2>/dev/null || true' EXIT
for _ in $(seq 60); do curl -s -o /dev/null "$ARCHE_APP_URL/icon.svg" && break; sleep 1; done
run pnpm check:app
cd contracts
run cargo test
echo "CLEAN CLONE PASSED [${SECONDS}s]"
