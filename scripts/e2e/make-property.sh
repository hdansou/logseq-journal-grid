#!/usr/bin/env bash
# Create user properties of a given type through the Logseq UI.
#
# A plugin (or the host API) cannot create :user.property/* — it gets :plugin.property.<id>/* instead — so fixtures need
# this UI pass. Requires a page open in the playwright-cli browser (any page with a "Set property" button).
#
# Usage:  scripts/e2e/make-property.sh Checkbox "Jogging" "Meditation"
#         scripts/e2e/make-property.sh Number "Sleep"
set -uo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib.sh"

type="$1"; shift
for name in "$@"; do
  pc press Escape >/dev/null 2>&1; sleep 1
  # DOM click, not pc click: an absolutely positioned lui-box in the page layout intercepts pointer events.
  pc eval "(Array.from(document.querySelectorAll('button')).find(function(b){return /^(Add|Set) property\$/.test(b.textContent.trim())}) || {click: function(){}}).click() || 'clicked'" >/dev/null 2>&1; sleep 2
  f=$(snap); tb=$(refline 'textbox "Add or change property"' "$f")
  [[ -z "$tb" ]] && { echo "$name: property textbox never appeared"; continue; }
  pc fill "$tb" "$name" >/dev/null 2>&1; sleep 2
  f=$(snap); nw=$(refline "New option: ${name//+/\\+}" "$f")
  if [[ -z "$nw" ]]; then
    echo "$name: no '+ New option' — it probably exists already"; pc press Escape >/dev/null 2>&1; continue
  fi
  pc click "$nw" >/dev/null 2>&1; sleep 3
  f=$(snap); opt=$(refline "option \"$type\"" "$f")
  [[ -z "$opt" ]] && { echo "$name: type picker had no $type option"; grep -oE 'option "[^"]+"' "$f" | head -12; pc press Escape >/dev/null 2>&1; continue; }
  pc click "$opt" >/dev/null 2>&1; sleep 3
  pc press Escape >/dev/null 2>&1; sleep 1
  echo "$name: created ($type)"
done
