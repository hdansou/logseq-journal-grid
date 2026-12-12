# Feature: Journal Grid (v1)

## Goal
Show one month of Logseq DB journals as a grid of days × habits with a sleep line, and make that grid the fastest place to log the habits.

## Users
One person keeping a daily journal in a Logseq DB graph who tracks a few habits and sleep. Most common path: open the grid, log today's cells with a few keystrokes, close it. Reflective path: scroll the month, open a past day to read it.

## Prototype reference
Variant B, expanded row: `docs/prototype/project/Expanded.dc.html` (canvas: https://claude.ai/artifact/1shp6DrpH3fAH7DWGsGuqG). Variant C (`Calendar.dc.html`) is the second view.

## Constraints
- Must: DB graphs only (`unsupportedGraphType: "file"`).
- Must: the plugin never creates user properties. It can't: Logseq rejects plugin writes to `:user.property/*` definitions. The user creates them; the plugin discovers them and writes *values* only.
- Must: rename-safe. Properties are matched by `:db/ident`, never by display name.
- Must: a failed query never blanks the grid. Keep the last good data and show a quiet error line.
- Must: work in light and dark themes.
- Must: keyboard-complete. j/k days, h/l habits, space cycles the cell, t today, enter opens the day, [ / ] month, Esc closes. Registered inside the iframe, because host keybindings don't fire while it has focus.
- Performance: a month is at most 31 rows. One query to read the month, one write per cell press. Re-render under 16 ms.
- Dev server on port **8092** with `strictPort` (8080 is taken by five sibling plugins, 8090 by OutlineCanvas).

## Design decisions
1. **Habit cell = checkbox property with three states.** Absent = unset, `true` = yes, `false` = no. Space or a click cycles unset → yes → no → unset. *Because* "didn't do it" must differ from "didn't log it" for totals to be honest. Alternative considered: two states.
2. **Habit columns are properties tagged `#habit`.** A property also tagged `#bad-habit` uses the bad polarity: orange when yes, and its total reads "N days" instead of "N/M". Tag names are settings (`habitTag`, `badHabitTag`). *Because* this mirrors OutlineCanvas's `semantic-connector` discovery and is rename-safe. Alternatives: properties of a `#Day` tag, or names in settings.
3. **A tagged property that isn't a checkbox is skipped**, with one line in the panel: "Reading is a number property; habits must be checkboxes."
4. **Column order** follows the properties' `:block/order` on the tag page, falling back to the title. (Check in task 1 whether the tag page gives a usable order.)
5. **Sleep = a number property tagged `#sleep-hours`** (tag name is a setting). Not `#sleep`: Logseq matches names regardless of case, so a `sleep` tag is easily confused with a property called Sleep (decided 2026-12-11). It holds hours (e.g. 7.5). The open row shows "7.5h of sleep"; there are no bed or wake times in v1. If several properties carry the tag, the first wins.
6. **Day title** = the page's `title` property if set, else the text of its first top-level block with markup stripped and cut to one line. Empty journal → "Untitled".
7. **Days with no journal page** show a dimmed empty row with no cells. Creating the page is out of scope for v1.
8. **Future days** are dimmed and read-only.
9. **Writes are optimistic.** Update the cell at once, then `upsertBlockProperty(pageUuid, ident, bool)` or `removeBlockProperty` for unset. Roll back and show the error line if the write fails.
10. **Hosting** copies OutlineCanvas: a docked right strip that follows the shared dock order (copy `src/dock.ts` verbatim; the contract requires both copies to stay equal), plus a full-screen toggle. Toolbar button, command palette entry and a `mod+shift+j` shortcut.
11. **Rendering is HTML/CSS plus one SVG** for the sleep line, not Canvas2D. Text, focus, buttons and accessibility come for free.
12. **Live updates** use `logseq.DB.onChanged`, debounced 500 ms. The handler also re-runs discovery, because tagging a property adds a column without any settings change.
13. **Views:** Grid (Variant B) and Calendar (Variant C), switched by a two-button toggle in the header. Both render from the same month model. Calendar adds a "Colour the month by" picker (all habits or one habit) and per-habit streaks.
14. **Totals row** under the grid: good habit "yes / logged days", bad habit "N days", sleep "avg X.Xh".
15. **Opening a day** navigates the main Logseq window to that journal (`App.pushState('page', {name})`). The panel stays open.

## Data model
```
Column   { ident, title, bad: boolean }                        // discovered
Month    { year, month, today: JournalDay | null }               // JournalDay = yyyymmdd int
DayRow   { day: JournalDay, pageUuid?: string, title: string,
           preview: string, cells: Record<ident, true|false|null>,
           sleep: number | null, future: boolean, missing: boolean }
Totals   { [ident]: { yes, logged } , sleepAvg: number | null }
```
Read path: one Datalog query for pages with `:block/journal-day` in [yyyymm01, yyyymm31], pulling the habit idents, the sleep ident and the `title` property. Then one query for those pages' top-level blocks (lowest `:block/order`) to get title and preview.

## Out of scope (v1)
- Creating missing journal pages, and an "Add new entry" button.
- Bed and wake times; deriving hours from times.
- Inline `{{renderer}}` macro / PNG export.
- Non-checkbox habits (counts, ratings, mood).
- Multi-month or year views, search.
- File graphs.

## Open questions
- Does `upsertBlockProperty(uuid, ident, false)` store an explicit `false` for a checkbox, and does it read back as `false` rather than absent? Answered by the spike in task 1. If not, the "no" state needs a different storage plan, and this spec goes back for review before going on.
- Do `@logseq/libs` 0.3.3 → 0.3.6 change any API used here? Check in task 1.
