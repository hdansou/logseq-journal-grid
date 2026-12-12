#!/usr/bin/env bash
# Render the grid from the LIVE graph without the plugin installed: run the plugin's own queries in the playwright-cli
# browser, build the model and view in node, and screenshot the result. Usage: preview-grid.sh [cursorRow] [light|dark]
# Env: VIEW=calendar (LENS=<habit title>), COMPACT=1, DOCKED=0, MONTH=2027-01 to show another month, HABIT_TAG=x BAD_HABIT_TAG=y to preview other tag names (both unmatched = the setup card).
set -euo pipefail
cd "$(dirname "$0")"
source lib.sh
tmp=$(mktemp -d)
npx tsx preview-payload.mts "${MONTH:-2026-12}" > "$tmp/p1.js"
eval_async "$tmp/p1.js" __jgPreview 20 | python3 -c 'import json,sys; print(json.loads(sys.stdin.read()))' > "$tmp/phase1.json"
npx tsx preview-render.mts queries "$tmp/phase1.json" > "$tmp/p2.js"
eval_async "$tmp/p2.js" __jgMonth 20 | python3 -c 'import json,sys; print(json.loads(sys.stdin.read()))' > "$tmp/month.json"
OUT="$tmp/preview.html" THEME="${2:-light}" npx tsx preview-render.mts html "$tmp/phase1.json" "$tmp/month.json" "${1:-6}"
cp "$tmp/preview.html" ./.playwright-cli/preview.html
echo "html: $(pwd)/.playwright-cli/preview.html"
