#!/usr/bin/env bash
set -euo pipefail

REPO_URL="https://github.com/almuslavish/PRM-LSM.git"
SITE_URL="https://almuslavish.github.io/PRM-LSM"

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

rm -rf out
GITHUB_PAGES=true NEXT_PUBLIC_SITE_URL="$SITE_URL" npm run build

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

cp -R out/. "$TMP_DIR"

git -C "$TMP_DIR" init -b gh-pages >/dev/null
git -C "$TMP_DIR" add -A
git -C "$TMP_DIR" commit -m "Deploy $(date -u +%Y-%m-%dT%H:%M:%SZ)" >/dev/null
git -C "$TMP_DIR" push --force "$REPO_URL" gh-pages

echo "Deployed to $SITE_URL"
