# API notes (task 1 spike, 2026-12-11)

Verified live against the Logseq dev web app at :3001, in-memory `logseq_db_Demo` graph, via `playwright-cli` + host `logseq.api.*` (same handlers the plugin SDK calls). `@logseq/libs` 0.3.6.

| Question | Result | Exact call |
|---|---|---|
| Checkbox `false` round-trips | **Works.** Stored as an explicit `false`; `get_block_properties` returns `false`, Datalog `[?p ident ?v]` yields `false`. Spec decision 1 stands. | `upsertBlockProperty(pageUuid, ident, false)` |
| Clear a checkbox (unset) | Works. The attribute disappears from the entity. | `removeBlockProperty(pageUuid, ident)` |
| Number property (sleep) | Write works; `get_block_properties` shows `7.5`. **In Datalog the attribute holds a value *entity* id (e.g. `197`), not the number:** join through `:logseq.property/value`. Same for default-type (text) properties: join through `:block/title`. Checkbox values are stored raw (`true`/`false`). | write: `upsertBlockProperty(pageUuid, ident, 7.5)`; read: `[?p SLEEP ?e] [?e :logseq.property/value ?n]` |
| Journal pages of a month | Works. `:block/journal-day` is an int `yyyymmdd`. | `[:find ... :where [?p :block/journal-day ?d] [(>= ?d 20261201)] [(<= ?d 20261231)]]` |
| Journal page uuid | Deterministic: `00000001-2026-1201-0000-000000000000` for Dec 1 2026. Don't rely on it; read it from the query. | — |
| First block of a page | Works. `:block/parent ?p`; `:block/order` is a fractional-index **string** (`a0`, `a1`): sort lexically, take the min. | `[?b :block/parent ?p] [?b :block/order ?o] [?b :block/title ?t]` |
| **Block title text** | **Raw title stores refs as ids:** `Wanting [[<uuid>]] #[[<uuid>]] today`. To show it, swap each uuid for its title via `:block/refs`. Task 4 must do this. | `[?b :block/refs ?r] [?r :block/uuid ?u] [?r :block/title ?t]` |
| Tag a property `#habit` | Works with uuids. The property entity then has `:block/tags` → the tag. | `createTag("habit")`, `addBlockTag(propUuid, tagUuid)` |
| Discover tagged properties + type | Works. `:logseq.property/type` is `"checkbox"` / `"number"`. Properties carry `:block/order` (e.g. `b1V`), usable for column order. | `[?t :block/title "habit"] [?t :block/tags :logseq.class/Tag] [?p :block/tags ?t] [?p :db/ident ?i] [?p :logseq.property/type ?ty] [(get-else $ ?p :block/order "") ?o]` |
| Open a journal in the main window | Works with the lower-cased page title. | `App.pushState("page", { name: "dec 1st, 2026" })` |
| libs 0.3.3 → 0.3.6 | Additive only (`deleteRecycledPagePermanently`, `restorePage`, `execute`, `register`). The signatures used here are unchanged. | diff of `LSPlugin.d.ts` |

## Query shapes

Use scalar `:find` tuples, not pulls: pulled keys change shape between paths, while tuples come back as `[number, "string", …]`. Attribute idents in results are strings with a leading colon (`":user.property/x"`); uuids are strings.

## Caveats

- `upsertProperty` from the host or a plugin creates `:plugin.property.<id>/*`, never `:user.property/*` (as known). The spike used plugin-namespaced properties; **value writes to a UI-created `:user.property/*` checkbox are confirmed in the live pass (task 11)**, which OutlineCanvas's experience says is allowed.
- `pushState` wants the page name. Using the title lower-cased worked; uuid navigation wasn't tried.
- Tag lookup by `:block/title "habit"` is fine for the default, but the tag name is a setting. Match case-insensitively on the title.
