## Task List: Journal Grid v1

Spec: ../docs/spec.md
Prototype: ../docs/prototype/project/Expanded.dc.html (Calendar.dc.html for task 10)
Started: 2026-12-11
Status: released v1.0.0 (2026-12-12, private repo); task 11 has a real-mouse pass left

Every task ends with `npm run typecheck && npm test && npm run build` green and one commit (`… (TASKS n)`).

### Tasks

- [x] **0. Scaffold** — `package.json` (author Danzu, `@logseq/libs` ^0.3.6), `vite.config.ts` (port 8092, strictPort), `tsconfig.json`, `vitest.config.ts`, `src/index.ts` registering a toolbar button that opens an empty panel
      Test: typecheck/test/build pass; panel opens after "Load plugin from web url" → http://localhost:8092
      Est: ~20 min

- [x] **1. API spike (risk first)** — `docs/api-notes.md`, throwaway `scripts/spike.ts`
      Verify live in a test graph: checkbox `false` round-trips via upsertBlockProperty and reads back as false; removeBlockProperty clears it; journal-day range query; first-block query; `#habit` / `#bad-habit` / `#sleep` tag discovery; property type read (checkbox vs number); App.pushState to a journal; libs 0.3.3→0.3.6 changelog diff
      Test: every item recorded as works/doesn't with the exact call. If `false` doesn't round-trip → stop and revise spec decision 1
      Est: ~45 min

- [x] **2. Month math (RED→GREEN)** — `src/month.ts` + test
      journalDay(y,m,d), daysIn, weekday, today, prev/next month, range bounds
      Test: Dec 2026 starts Tue, has 31 days; Feb 2028 has 29; Jan ← Dec rolls the year; today uses local date
      Est: ~20 min

- [x] **3. Discovery (RED→GREEN)** — `src/discovery.ts` + test
      Query rows → `Column[]` + sleep ident + skipped-notices; ordering; bad polarity; non-checkbox skipped; query failure → previous result
      Test: fixtures for 0 habits, mixed types, two #sleep properties, renamed property (same ident)
      Est: ~30 min

- [x] **4. Month model (RED→GREEN)** — `src/model.ts` + test
      Query rows → `DayRow[]` for every day of the month (missing/future flags), title rule (title prop > first block, markup stripped), preview, tri-state cells, sleep; `Totals`
      Test: missing day 9, future days, empty journal → "Untitled", `[[link]]`/`#tag` stripped from titles, totals count only past logged days
      Est: ~40 min

- [x] **5. Writes + keyboard reducer (RED→GREEN)** — `src/writes.ts`, `src/keys.ts` + tests
      `nextState`, write op chosen per state (upsert true / upsert false / remove), optimistic apply + rollback; pure reducer for cursor (j/k/h/l/t/[ ]/space/enter) with clamps and future/missing guards
      Test: mocked `logseq.Editor` call shapes; rollback on rejection; cursor never lands outside rows/columns; space on a future day is a no-op with a notice
      Est: ~40 min

- [x] **6. Grid view (Variant B)** — `src/views/grid.ts`, `src/styles.css`, `src/theme.ts`
      Header (month nav, Today, view toggle), rotated habit labels, rows, expanded row (title, preview, Open day), cells as buttons with aria-labels, sleep SVG with variable row heights, totals row, error/notice line; light + dark tokens
      Test: render tests for open/closed/missing/future rows and sleep path gaps; matches prototype B side by side in a live pass
      Est: ~60 min

- [x] **7. Empty and setup states** — in `src/views/grid.ts`
      No `#habit` properties → setup card explaining "create a checkbox property, tag it #habit"; no journals this month; query error keeps last data
      Test: render tests for each state
      Est: ~20 min

- [x] **8. Hosting: dock + full screen** — `src/dock.ts` (verbatim copy from OutlineCanvas), `src/host.ts`, `src/index.ts`
      Dock strip with shared order + reserve-space CSS via provideStyle, full-screen toggle, toolbar button, command, `mod+shift+j`, Esc closes, Open day → App.pushState
      Test: dock.test.ts copied and green; live: docks beside OutlineCanvas without overlap
      Est: ~45 min

- [x] **9. Live updates** — `src/index.ts`
      DB.onChanged → 500 ms debounce → rediscover + reload month; ignore echoes of our own writes
      Test: unit test of debounce/coalescing; live: tagging a new property adds a column without reload
      Est: ~20 min

- [x] **10. Calendar view (Variant C)** — `src/views/calendar.ts`
      Same model; Mon-first grid, tiles with title, cells, sleep bar; lens picker; streaks (in `src/model.ts`, tested); selected-day panel with Open day; view choice remembered in plugin settings
      Test: streak tests; render tests for lens colouring; live pass against prototype C
      Est: ~50 min

- [ ] **11. Live verification + polish** — `scripts/logseq-smoke.sh`, `README.md`
      Browser pass: every key binding, write round-trip, rollback (simulate failure), dark theme, dock with OutlineCanvas open; README with setup steps (create + tag properties)
      Test: smoke script passes; checklist in progress log all ticked
      Est: ~45 min

- [x] **12. Review** — run code-review on the full changeset; status → done
      Est: ~20 min

### Progress Log
<!-- Updated during implementation -->
- [x] Task 0: Done — scaffold green (typecheck/test/build). Dropped `"type": "module"`: it breaks vite-plugin-logseq's CJS default export. `passWithNoTests` until task 2 adds tests.
- [x] Task 1: Done — docs/api-notes.md. `false` round-trips; spec decision 1 stands. New requirement for task 4: block titles store refs as `[[uuid]]` / `#[[uuid]]`, so resolve them via `:block/refs`. User-property value writes are confirmed in task 11.
- [x] Task 2: Done — src/month.ts, 7 tests green.
- [x] Task 3: Done — src/discovery.ts, 10 tests; DISCOVERY_QUERY checked live against the Demo graph. A property tagged only #bad-habit also counts as a habit (friendlier than requiring both tags).
- [x] Task 4: Done — src/model.ts (18 tests), discovery now also finds the `title` property by name. Every query in monthQueries checked live. Found: number/text property values are entities in Datalog (join via :logseq.property/value / :block/title); recorded in api-notes. vitest config → .mts (silences the CJS warning).
- [x] Task 5: Done — src/writes.ts (cycle + optimistic write + per-cell rollback), src/keys.ts (pure reducer, `v` toggles view). Model now carries `columns`; totalsOf extracted. 48 tests.
- [ ] Task 6: Code done, live check pending — src/views/{grid,shell,common}.ts, styles.css (light + dark), settings.ts, index.ts wiring (full screen until task 8). 59 tests. TDD slip: grid.ts was written before grid.test.ts; the tests then caught a vacuous assertion and a bad helper. Blocked on the live pass: the playwright profile has no plugin, and this Logseq web build's Plugins page has no "Load plugin from web url" menu even in developer mode (no "more" dropdown rendered; frontend.handler.plugin isn't on window).
- [x] Task 6 (visual): Seeded a realistic December into the Demo graph through the UI + API (scripts/e2e/make-property.sh, seed-month.sh) and rendered the grid from the plugin's own queries on that live data (preview-grid.sh). The live look caught a layout bug the suite missed: rows had no column template, so cells stacked in the first column. Fixed with one `--cols` variable plus a regression test. The sleep label also overlapped its dot; fixed. Light and dark checked. **Still pending: clicks and keys inside the real plugin iframe (needs the install), folded into task 11.**
- [x] Decision 2026-12-11: default sleep tag is `sleep-hours`, not `sleep` (a `sleep` tag is easily confused with a property called Sleep). Settings, spec, seed and README updated; re-seeded and confirmed discovery finds Sleep through `#sleep-hours` alone.
- [x] Task 7: Done — setup card (quotes the configured tag names), banners for "no journal pages yet", "hasn’t started yet" and a missing sleep property; shell tests for the refresh error. Previewed live (MONTH / HABIT_TAG / BAD_HABIT_TAG env on preview-grid.sh), which caught a second layout bug: zero habit columns gave `repeat(0, 44px)`, an invalid template, and the rows collapsed. Fixed + regression test. 72 tests.
- [x] Task 8: Done in code — src/dock.ts + dock.test.ts copied verbatim from OutlineCanvas (contract stays equal); src/host.ts ports mirror mode (fixed 40vw, no resize handle: YAGNI for v1), with tested containerStyle/hostCss; header toggle ⤢/⤡; Open day keeps the docked strip open. A preview at 576px (40vw of 1440) showed the strip was cramped, so the grid got a compact size (<760px): 48/34/112px columns, every-other-hour labels, short sleep label. **Host glue (reserve strip, sit beside OutlineCanvas) is checked live in task 11.** 87 tests.
- [x] Task 9: Done in code — src/live.ts (debounce 500 ms, waits for in-flight writes instead of naive echo-ignoring, skips while hidden, never overlaps; 5 fake-timer tests). DB.onChanged and settings changes poke it. **"Tagging a property adds a column without reload" is checked live in task 11.** 92 tests.
- [x] Task 10: Done — src/views/calendar.ts (Monday-first tiles with title, marks, sleep bar; lens picker with counts and streaks; selected-day panel with Open day), `streak` in model.ts (skips days without a journal, today counts only once yes), Grid/Calendar toggle in the header plus `v`, view remembered in settings. Previewed on the example December (wide light, docked dark): the live look caught a class clash where the sleep bar reused `.bar`, the header class, and blew the header up. Renamed + regression test. 106 tests. Note: in the calendar, j/k still move one day and h/l one habit, the same as the grid.
- [~] Task 11 (desktop app, 2026-12-11): second Logseq-DB instance on a throwaway graph JG-Test, plugin loaded from the repo folder (now in the shared dev-plugin list), properties created via `logseq upsert property`, December seeded with seed-month.js. Passed through CDP: clicks cycle unset→yes→no→unset and store true/false/removed; j/k/h/l + space write; edits in Logseq and a newly tagged #habit property appear live (~1.5 s); docks left of OutlineCanvas v1.3.0 (unstamped) with margin = both widths, slides back when it closes; Open day navigates and keeps the strip; full-screen toggle and back; v → calendar, lens, view saved; Esc closes and releases the margin. **Found 3 bugs:** (1) at 392px (40vw of a 980px window) the title column collapsed and rows overlapped → title keeps 120px and the grid scrolls sideways; (2) the open row's wrapped title + preview pushed Open day into the next row → body is exactly --open-h tall, preview gives way; (3) discovery sorted fractional order keys with localeCompare → by char code. Not yet: real-mouse clicks, dark theme in the app. 108 tests.

## Production-hardening pass (2026-12-12)

Applied (punch list A, C, D, E plus a security audit; the standards port #0 is deferred to after 1.0.0):
- [x] A1 mod+shift+j closes the grid while the frame has focus (`isToggleChord`, tested); A2 toolbar button toggles.
- [x] C README rewritten (setup, keys, settings, privacy, install), CHANGELOG 1.0.0, icon.svg, manifest fields (`supportsDB`, `supportsDBOnly`, `minSDKVersion` 0.3.6, `icon`, `effect: true` because host.ts reads `parent.document` for the dock order).
- [x] D `dompurify` override ^3.5.1 (resolved 3.5.1; lodash-es, picomatch, postcss already resolve patched). `npm audit`: 0.
- [x] E publish.yml from the release template (typecheck + test before the zip); both workflows on Node 26 (current LTS); .gitignore widened; the teaser video stays untracked (docs/media/).
- [x] Security: values from the graph are checked, not trusted. Property idents must be keyword-shaped before they go into Datalog (else skipped with a notice); sleep values must be finite numbers (they reach HTML/SVG unescaped), checks must be booleans, title/block/ref text must be strings. All view text already went through `esc()`; no secrets, no network, no eval. 125 tests.
- [x] Checked in the desktop app: toolbar toggle, chord in the frame, grid renders.

Deferred:
- [ ] #0 Port to the plugin standard (bun, Biome, stricter tsconfig flags, `sdk.ts` seam).
- [ ] Task 11 real-mouse pass; `web: true` only after a run in app.logseq.com.
- [x] Independent security review (2026-12-12, a fresh reviewer, read-only): no script-injection path found. Fixed: sleep values outside 0–24 dropped and the tick loop bounded (`1e16` froze the frame, and with `effect: true` the app); raw block text cut before the quadratic cleaning regexes; `beforeunload` releases host observers; another plugin's non-numeric dock stamp reads as unstamped; release workflow split into a read-only build job and a write-only release job, `persist-credentials: false`, `npm ci --ignore-scripts`, the third-party release action pinned to a commit (v3.0.5, Node 24), first-party actions on current majors. Left as informational: discovery rows aren't type-checked (a bad row fails into "keep previous"), theme values pass through to CSS variables (a theme already controls the host). 129 tests.
