# Journal Grid — Logseq plugin (pre-spec)

A month view for Logseq DB journals: one row per day, one column per habit property, and a sleep line down the side. The grid is where you log, not only a report: a click or a key press writes the property to that day's journal page.

Status: prototyping. Three layout directions are in `docs/prototype/project/` (Design canvas artboards).

Starting decisions:
- Separate plugin from OutlineCanvas; reuses its dock contract (`src/dock.ts`) and theme approach.
- Habit columns are discovered from properties the user tags `habit` (plugins cannot create user properties).
- Three cell states: unset, yes, no. Each habit is good or bad, which sets its colour.
