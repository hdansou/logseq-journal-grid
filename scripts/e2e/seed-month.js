// Browser-eval payload: seed a realistic December 2026 for Journal Grid into the current graph.
//
// Run through scripts/e2e/seed-month.sh. Assumes the six user properties exist (scripts/e2e/make-property.sh creates
// them through the UI; a plugin cannot). Idempotent: re-running rewrites each day's blocks and values.
//
// IMPORTANT: a single expression with NO trailing semicolon. playwright-cli splices it into `() => ( … )`.
void (window.__jgSeed = (async function () {
  var out = { tagged: [], days: [], skipped: [], step: "start" };
  try { return await run(out); } catch (e) { return { failedAt: out.step, error: String(e), done: out }; }
  async function run(out) {
  var api = logseq.api;

  // --- find the properties by title (the fixture's own names) -----------------
  var rows = await api.datascript_query('[:find ?u ?i ?t :where [?p :logseq.property/type ?ty] [?p :block/uuid ?u] [?p :db/ident ?i] [?p :block/title ?t] [(str ?i) ?s] [(clojure.string/starts-with? ?s ":user.property/")]]');
  var prop = {};
  rows.forEach(function (r) { prop[r[2]] = { uuid: r[0], ident: r[1] }; });
  var HABITS = ["Jogging", "Meditation", "Read 5+ pages", "5h+ screentime", "Smoking"];
  var missing = HABITS.concat(["Sleep"]).filter(function (n) { return !prop[n]; });
  if (missing.length) return { error: "create these properties first: " + missing.join(", ") };

  // --- tag them: #habit on all five, #bad-habit on the last two, #sleep-hours on Sleep ---
  out.step = "tags";
  // Look tags up by their Tag class: get_page("sleep") would return the Sleep *property* (names match case-insensitively).
  async function tag(name) {
    var hit = await api.datascript_query('[:find ?u :where [?t :block/tags :logseq.class/Tag] [?t :block/title "' + name + '"] [?t :block/uuid ?u]]');
    return hit.length ? { uuid: hit[0][0] } : api.create_tag(name);
  }
  var habit = await tag("habit"), bad = await tag("bad-habit"), sleep = await tag("sleep-hours");
  for (var h = 0; h < HABITS.length; h++) {
    out.step = "tag " + HABITS[h];
    await api.add_block_tag(prop[HABITS[h]].uuid, habit.uuid);
    out.tagged.push(HABITS[h] + " #habit");
    if (h >= 3) { await api.add_block_tag(prop[HABITS[h]].uuid, bad.uuid); out.tagged.push(HABITS[h] + " #bad-habit"); }
  }
  await api.add_block_tag(prop.Sleep.uuid, sleep.uuid);
  out.tagged.push("Sleep #sleep-hours");

  // --- eleven days; Dec 9 has no journal on purpose ---------------------------
  // [day, title line, more text, [jog, med, read, screen, smoke] (1 yes, 0 no, null unset), sleep hours]
  var DAYS = [
    [1, "A soft beginning to December", "Slow start. Coffee by the window, no plans until noon, and that felt right.", [1, 1, 1, 1, null], 6],
    [2, "Heavy mornings, small wins", "Woke up groggy three days running. Still shipped the small fix I had been avoiding.", [1, 1, null, 1, 0], 7],
    [3, "Questioning the timeline", "Re-read the plan for Q1. Half of it assumes a pace I have never kept.", [1, 0, 1, 1, 0], 5],
    [4, "Deserted", "Office was empty. Got more done in four quiet hours than all of last week.", [1, 1, 1, 0, 1], 7],
    [5, "Too many open tabs", "Forty browser tabs and none of them the thing I meant to do. Closed them all at six.", [0, 1, null, 1, 0], 8],
    [6, "Learning to rest", "Took the afternoon off on purpose. Long walk, early dinner, no screens after nine.", [1, 1, 1, 0, 0], 7.5],
    [7, "Wanting steadiness", "Noticed how easily small things affect my [[mood]]: a comment, a look, a memory. Maybe steadiness is something you practise, not something you are born with. #reflection", [1, 0, 1, 1, 0], 7],
    [8, "Noticing the growth", "Looked back at the October notes. The habits are sticking more than I thought.", [1, 1, 1, 1, 1], 8],
    [10, "Moving with time", "A good rhythm today. Deep work in the morning, errands after lunch.", [1, 1, null, 1, 1], 9],
    [11, "An alright day", "Nothing special, nothing wrong. Writing it down anyway.", [null, 1, 1, 1, null], 8]
  ];

  for (var d = 0; d < DAYS.length; d++) {
    var day = DAYS[d], date = "2026-12-" + (day[0] < 10 ? "0" : "") + day[0];
    out.step = date + " page";
    var page = await api.create_journal_page(date);
    if (!page) { out.skipped.push(date); continue; }
    var tree = (await api.get_page_blocks_tree(page.uuid)) || [];
    for (var b = 0; b < tree.length; b++) await api.remove_block(tree[b].uuid);
    out.step = date + " blocks";
    await api.append_block_in_page(page.uuid, day[1]);
    await api.append_block_in_page(page.uuid, day[2]);
    for (var c = 0; c < HABITS.length; c++) {
      var v = day[3][c], ident = prop[HABITS[c]].ident;
      out.step = date + " " + HABITS[c] + "=" + v;
      if (v === null) await api.remove_block_property(page.uuid, ident);
      else await api.upsert_block_property(page.uuid, ident, v === 1);
    }
    out.step = date + " sleep";
    await api.upsert_block_property(page.uuid, prop.Sleep.ident, day[4]);
    out.days.push(date);
  }
  out.step = "done";
  return out;
  }
})())
