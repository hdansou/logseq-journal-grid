async ({ page, frame }) => {
  await page.evaluate(() => document.getElementById("teaser")?.remove());
  const f = frame();
  if (await page.evaluate(() => document.querySelector('.lsp-iframe-sandbox-container[data-pid="logseq-plugin-journal-grid"]').classList.contains("visible"))) {
    if (await f.locator('[data-action="dock"][aria-label="Dock to the right"]').count()) await f.locator('[data-action="dock"]').click();
    await f.locator('[data-action="view"][data-view="grid"]').click();
    await f.locator("body").press("Escape");
  }
  return page.evaluate(async () => {
    const q = (s) => logseq.api.datascript_query(s);
    const u = (await q('[:find ?u :where [?p :block/journal-day 20261211] [?p :block/uuid ?u]]'))[0][0];
    for (const name of ["Jogging", "Smoking"]) {
      const i = (await q(`[:find ?i :where [?p :block/title "${name}"] [?p :logseq.property/type :checkbox] [?p :db/ident ?i]]`))[0][0];
      await logseq.api.remove_block_property(u, i);
    }
    return Object.keys((await logseq.api.get_page_properties?.(u)) ?? {});
  });
}
