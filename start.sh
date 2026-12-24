#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 18 or newer is required. Download it from https://nodejs.org/"
  exit 1
fi

echo "Starting C&C Rules Command Console at http://127.0.0.1:3410 ..."
exec node server.mjs "$@"
