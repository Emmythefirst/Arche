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
run pnpm test
run pnpm typecheck
cd contracts
run cargo test
echo "CLEAN CLONE PASSED [${SECONDS}s]"
