#!/usr/bin/env bash
# Bumps the patch version, checks the project, then commits, tags and pushes.
# The tag triggers .github/workflows/release.yml, which builds and publishes the packages.
set -euo pipefail

cd "$(dirname "$0")/.."

if [ -n "$(git status --porcelain)" ]; then
  echo "Working tree is not clean; commit or stash first." >&2
  git status --short
  exit 1
fi

git fetch origin
if [ "$(git rev-parse @)" != "$(git rev-parse '@{u}')" ]; then
  echo "Branch differs from its upstream; pull or push first." >&2
  exit 1
fi

bun run check
bun scripts/version.ts
VERSION=$(bun -e 'console.log(require("./public/manifest.json").version)')
bun run package

git add public/manifest.json README.md
git commit -m "Release v$VERSION"
git tag -a "v$VERSION" -m "Release v$VERSION"
git push origin HEAD "v$VERSION"

echo "Released v$VERSION; the release workflow will attach the Chrome and Firefox packages."
