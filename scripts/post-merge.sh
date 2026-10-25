#!/usr/bin/env bash
set -euo pipefail

pnpm install --frozen-lockfile
node scripts/apply-beta-dev-schema.mjs
pnpm run build
