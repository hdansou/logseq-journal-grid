# E2E fixtures and preview

Drive the Logseq dev web app (:3001) through `playwright-cli`. Everything here targets the **Demo** graph of the
playwright profile, never a real one. In this build the Demo graph survives a page reload; the scripts are idempotent,
so re-running them on top of existing data is fine (`make-property.sh` skips properties that exist).

## Example month (December 2026)

```bash
# 1. a page must be open; the properties are made through the UI because plugins cannot create user properties
scripts/e2e/make-property.sh Checkbox "Jogging" "Meditation" "Read 5+ pages" "5h+ screentime" "Smoking"
scripts/e2e/make-property.sh Number "Sleep"
# 2. tag them (#habit, #bad-habit, #sleep-hours) and write Dec 1–11 (Dec 9 left out) with titles, yes/no/unset values, sleep
scripts/e2e/seed-month.sh
```

The fixture covers every cell state: yes, explicit no (the dash), unset, a bad habit done (orange), a day with no
journal, today's row, future days, and a gap in the sleep line.

## Preview without installing the plugin

```bash
scripts/e2e/preview-grid.sh [cursorRow] [light|dark]
```

Runs the plugin's own discovery and month queries in the live graph, builds the model and grid in node, and writes
`scripts/e2e/.playwright-cli/preview.html`, served by the dev server at
http://localhost:8092/scripts/e2e/.playwright-cli/preview.html. Open it in a second session
(`playwright-cli -s=jgprev goto …`) so the Logseq tab, and its in-memory graph, survive. It is static: clicks and
keys need the real plugin.

## Gotchas

- An absolutely positioned `lui-box` in Logseq's page layout intercepts pointer events, so `make-property.sh` clicks
  "Add/Set property" with a DOM `.click()`.
- `get_page("sleep")` returns the **Sleep property** (names match case-insensitively), not a `#sleep` tag. Look tags up
  by `:logseq.class/Tag`. This is why the default sleep tag is `sleep-hours`.
