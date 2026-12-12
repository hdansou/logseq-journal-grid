#!/usr/bin/env bash
# Seed December 2026 for Journal Grid: tag the six fixture properties and write Dec 1–11 (no Dec 9) with titles,
# habit values (yes, no and unset) and sleep hours. Create the properties first:
#   scripts/e2e/make-property.sh Checkbox "Jogging" "Meditation" "Read 5+ pages" "5h+ screentime" "Smoking"
#   scripts/e2e/make-property.sh Number "Sleep"
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib.sh"
eval_async "$(dirname "$0")/seed-month.js" __jgSeed 60
