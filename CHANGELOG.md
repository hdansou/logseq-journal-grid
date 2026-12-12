# Changelog

## [1.0.0] - 2026-12-12

First release: a month of your Logseq DB journal as a days × habits grid, logged in place.

### Added
- Grid view: one row per day, one column per checkbox property tagged `#habit`; the selected day opens with its first lines and an "Open day" button.
- Three-state cells (not logged, done, not done), written straight to the day's journal page; bad habits (`#bad-habit`) in red.
- Sleep line from a number property tagged `#sleep-hours`, with the night's hours on the selected day.
- Totals row: done / logged days per habit, days for bad habits, average sleep.
- Calendar view: colour the month by one habit, per-habit streaks, selected-day panel.
- Keyboard: `j k h l`, `space`, `enter`, `t`, `[ ]`, `v`, `esc`, `mod+shift+j`.
- Docked strip that takes its place beside other docked plugins (shared dock order with OutlineCanvas and Planner), or full screen; compact columns in narrow strips.
- Follows the theme loaded in Logseq (colours, font, light and dark), including a theme's own greens and reds.
- Live updates: edits made in Logseq, and newly tagged properties, show up without reopening.
- Setup card when no habit is tagged yet, and notes for months without journals.
- Settings: opening view, habit / bad-habit / sleep tag names, day-title property.

### Security
- Values read from the graph are checked before use: property ids before they go into queries, sleep hours (0–24) before they are drawn, habit checks and text by type. An extreme sleep value could otherwise freeze the grid.
- Long journal lines are cut before the preview is cleaned, so a pasted wall of brackets can't stall the grid.
- Host listeners are removed when the plugin unloads.
- Release workflow: read-only build job, a separate job holds the write token, install scripts skipped, the third-party release action pinned to a commit.
