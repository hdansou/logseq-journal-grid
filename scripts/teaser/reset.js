async ({ page, frame }) => {
  // Refuse to touch any graph but the throwaway one: another session can switch a shared test instance.
  const graph = await page.evaluate(() => logseq.api.get_current_graph()?.name);
  if (graph !== `logseq_db_${process.env.GRAPH ?? "JG-Test"}`) throw new Error(`refusing to run on ${graph}`);
  await page.evaluate(() => document.getElementById("teaser")?.remove());
  const f = frame();
  if (await page.evaluate(() => document.querySelector('.lsp-iframe-sandbox-container[data-pid="logseq-plugin-journal-grid"]').classList.contains("visible"))) {
    if (await f.locator('[data-action="dock"][aria-label="Dock to the right"]').count()) await f.locator('[data-action="dock"]').click();
    await f.locator('[data-action="view"][data-view="grid"]').click();
    await f.locator("body").press("Escape");
  }
  const now = new Date();
  const DAY = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
  return page.evaluate(async (day) => {
    const q = (s) => logseq.api.datascript_query(s);
    const u = (await q(`[:find ?u :where [?p :block/journal-day ${day}] [?p :block/uuid ?u]]`))[0][0];
    for (const name of ["Read 5+ pages", "Smoking"]) {
      const i = (await q(`[:find ?i :where [?p :block/title "${name}"] [?p :logseq.property/type :checkbox] [?p :db/ident ?i]]`))[0][0];
      await logseq.api.remove_block_property(u, i);
    }
    return Object.keys((await logseq.api.get_page_properties?.(u)) ?? {});
  }, DAY);
}
