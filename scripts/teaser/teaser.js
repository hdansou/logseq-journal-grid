async ({ page, frame }) => {
  // Refuse to touch any graph but the throwaway one: another session can switch a shared test instance.
  const graph = await page.evaluate(() => logseq.api.get_current_graph()?.name);
  if (graph !== `logseq_db_${process.env.GRAPH ?? "JG-Test"}`) throw new Error(`refusing to run on ${graph}`);
  const fs = require("node:fs");
  const DIR = process.env.DIR;
  const sleep = (ms) => page.waitForTimeout(ms);
  await page.setViewportSize({ width: 1440, height: 810 });
  const fs0 = require("node:fs");
  const icon = fs0.readFileSync(require("node:path").join(process.env.REPO, "icon.svg"), "utf8").replace(/width="64" height="64"/, 'width="132" height="132"');
  const now = new Date();
  const DAY = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
  const todayName = await page.evaluate(async (d) => (await logseq.api.datascript_query(`[:find ?n :where [?p :block/journal-day ${d}] [?p :block/name ?n]]`))[0]?.[0], DAY);
  if (!todayName) throw new Error(`no journal page for ${DAY}: seed today first`);
  // Start in light; the theme scene switches to dark live.
  await page.evaluate(() => logseq.api.set_theme_mode("light"));
  await page.evaluate((n) => logseq.api.push_state("page", { name: n }), todayName);
  await sleep(1200);

  // --- overlays in the host page: title card, caption, a visible pointer ---
  await page.evaluate(() => {
    document.getElementById("teaser")?.remove();
    const root = document.createElement("div");
    root.id = "teaser";
    root.innerHTML = `<style>
      #teaser * { box-sizing: border-box; }
      #t-card { position: fixed; inset: 0; z-index: 100000; pointer-events: none; display: flex; flex-direction: column; justify-content: center; padding-left: 120px;
        background: radial-gradient(120% 120% at 0% 0%, #17524b 0%, #0d2c2a 55%, #081b1a 100%); color: #eef6f3; transition: opacity .7s ease; }
      #t-card .k { font: 600 22px/1 -apple-system, system-ui; letter-spacing: .18em; text-transform: uppercase; color: #6fd8b4; }
      #t-card h1 { font: 500 112px/1.02 Georgia, "Times New Roman", serif; margin: 22px 0 18px; }
      #t-card p { font: 400 34px/1.35 -apple-system, system-ui; margin: 0; color: #b9cfca; max-width: 900px; }
      #t-card .icon { margin-bottom: 30px; filter: drop-shadow(0 14px 30px rgba(0,0,0,.35)); }
      #t-card .icon svg { display: block; }
      #t-card .meta { margin-top: 40px; font: 500 24px/1 -apple-system, system-ui; color: #6fd8b4; letter-spacing: .02em; }
      #t-cap { position: fixed; left: 48px; bottom: 48px; z-index: 99999; pointer-events: none; max-width: 760px; padding: 20px 28px; border-radius: 18px;
        background: rgba(10, 30, 29, .92); color: #f2faf7; font: 600 32px/1.25 -apple-system, system-ui; box-shadow: 0 18px 50px rgba(0,0,0,.25);
        opacity: 0; transform: translateY(14px); transition: opacity .4s ease, transform .4s ease; }
      #t-cap.on { opacity: 1; transform: none; }
      #t-cap small { display: block; font-weight: 400; font-size: 22px; color: #9fd9c6; margin-top: 6px; }
      #t-cur { position: fixed; left: 0; top: 0; z-index: 100001; width: 30px; height: 30px; pointer-events: none; opacity: 0;
        transition: transform .7s cubic-bezier(.3,.7,.2,1), opacity .3s; filter: drop-shadow(0 3px 4px rgba(0,0,0,.35)); }
      #t-ring { position: fixed; z-index: 100000; width: 44px; height: 44px; margin: -22px 0 0 -22px; border-radius: 50%; border: 3px solid #1a8f74;
        pointer-events: none; opacity: 0; }
      #t-ring.go { animation: ring .5s ease-out; }
      @keyframes ring { from { opacity: .9; transform: scale(.4); } to { opacity: 0; transform: scale(1.4); } }
    </style>
    <div id="t-card"></div><div id="t-cap"></div>
    <svg id="t-cur" viewBox="0 0 24 24"><path d="M4 2 L4 20 L9 15.5 L12.5 22 L15.5 20.6 L12.2 14.2 L19 14 Z" fill="#fff" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg>
    <div id="t-ring"></div>`;
    document.body.appendChild(root);
    const card = root.querySelector("#t-card"), cap = root.querySelector("#t-cap"), cur = root.querySelector("#t-cur"), ring = root.querySelector("#t-ring");
    window.__t = {
      card(html) { if (html === null) { card.style.opacity = "0"; } else { card.innerHTML = html; card.style.opacity = "1"; } },
      cap(text, sub) { cap.classList.remove("on"); setTimeout(() => { if (!text) return; cap.innerHTML = text + (sub ? `<small>${sub}</small>` : ""); cap.classList.add("on"); }, text && cap.textContent ? 380 : 0); },
      cur(x, y, show = true) { cur.style.opacity = show ? "1" : "0"; cur.style.transform = `translate(${x - 4}px, ${y - 2}px)`; },
      ring(x, y) { ring.style.left = x + "px"; ring.style.top = y + "px"; ring.classList.remove("go"); void ring.offsetWidth; ring.classList.add("go"); },
    };
    window.__t.cur(700, 500, false);
  });
  const t = (fn, ...a) => page.evaluate(([fn, a]) => window.__t[fn](...a), [fn, a]);
  const mark = `<div class="icon">${icon}</div>`;
  await t("card", `${mark}<div class="k">Logseq DB plugin</div><h1>Journal Grid</h1><p>Your journal as a month: habits, sleep and streaks, logged right where you write.</p>`);

  // --- record ---
  const cdp = await page.context().newCDPSession(page);
  let n = 0;
  cdp.on("Page.screencastFrame", async (e) => {
    fs.writeFileSync(`${DIR}/f${String(n++).padStart(5, "0")}_${e.metadata.timestamp.toFixed(4)}.jpg`, Buffer.from(e.data, "base64"));
    await cdp.send("Page.screencastFrameAck", { sessionId: e.sessionId }).catch(() => {});
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 88, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });

  const center = async (loc) => { const b = await loc.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const click = async (loc, pause = 250) => {
    const [x, y] = await center(loc);
    await t("cur", x, y, true);
    await sleep(800);
    await t("ring", x, y);
    await page.mouse.click(x, y);
    await sleep(pause);
  };
  const key = async (k, ms) => { await page.keyboard.press(k); await sleep(ms); };
  const jg = () => LSPluginCore.registeredPlugins.get("logseq-plugin-journal-grid");

  await sleep(3200);
  await t("card", null);
  await sleep(900);

  // 1. open, docked beside the journal page
  await t("cap", "A month of your journal, beside your notes");
  await sleep(1300);
  await page.evaluate(() => LSPluginCore.registeredPlugins.get("logseq-plugin-journal-grid").caller.callUserModel("toggleJournalGrid"));
  await sleep(2600);

  // 2. walk the days
  await t("cap", "Walk the month with the keyboard", "j / k · each day opens with its first lines");
  await sleep(700);
  for (let i = 0; i < 3; i++) await key("k", 650);
  for (let i = 0; i < 3; i++) await key("j", 450);
  await sleep(700);

  // 3. log a habit: the day's page on the left updates live
  await t("cap", "One click logs it", "written straight into the day’s page");
  await sleep(600);
  // Read 5+ pages (col 2) and Smoking (col 4) start unlogged today; reset.js clears them again.
  await click(frame().locator(`.cell[data-day="${DAY}"][data-col="2"]`), 1700);
  await click(frame().locator(`.cell[data-day="${DAY}"][data-col="4"]`), 900);
  await click(frame().locator(`.cell[data-day="${DAY}"][data-col="4"]`), 1100);
  await t("cap", "Bad habits in red. Sleep as a line.", "yes · no · not logged: three states per cell");
  await page.evaluate(() => { const c = document.getElementById("t-cur"); c.style.opacity = "0"; });
  await sleep(2600);

  // 4. follows the theme: switch Logseq to dark, the grid follows
  await t("cap", "It wears your Logseq theme", "colours and font follow it, light or dark");
  await sleep(1500);
  await page.evaluate(() => logseq.api.set_theme_mode("dark"));
  await sleep(2600);

  // 5. full screen
  await t("cap", "Go full screen for the big picture");
  await sleep(500);
  await click(frame().locator('[data-action="dock"]'), 2200);

  // 6. calendar with lenses and streaks
  await t("cap", "…or flip to a calendar", "colour the month by one habit, streaks included");
  await sleep(500);
  await click(frame().locator('[data-action="view"][data-view="calendar"]'), 1300);
  await click(frame().locator(".lens", { hasText: "Jogging" }), 1500);
  await click(frame().locator(".lens", { hasText: "Smoking" }), 1500);
  await click(frame().locator('.tile[data-day="20261207"] .daynum'), 1800);
  await page.evaluate(() => { document.getElementById("t-cur").style.opacity = "0"; });
  await t("cap", null);
  await sleep(500);

  // end card
  await t("card", `${mark}<div class="k">Logseq DB plugin</div><h1>Journal Grid</h1><p>Habits · sleep · calendar · keyboard-first.<br>Tag a property <b style="color:#6fd8b4">#habit</b> and it becomes a column.</p><div class="meta">v1.0.0 · free and open source</div>`);
  await sleep(3800);
  await cdp.send("Page.stopScreencast");
  await sleep(300);

  // --- restore: close, put the grid back, remove overlays, undo the two cells ---
  await frame().locator('[data-action="view"][data-view="grid"]').click();
  await frame().locator('[data-action="dock"]').click();
  await frame().locator("body").press("Escape");
  await page.evaluate(async (day) => {
    document.getElementById("teaser")?.remove();
    const q = (s) => logseq.api.datascript_query(s);
    const u = (await q(`[:find ?u :where [?p :block/journal-day ${day}] [?p :block/uuid ?u]]`))[0][0];
    for (const name of ["Read 5+ pages", "Smoking"]) {
      const i = (await q(`[:find ?i :where [?p :block/title "${name}"] [?p :logseq.property/type :checkbox] [?p :db/ident ?i]]`))[0][0];
      await logseq.api.remove_block_property(u, i);
    }
  }, DAY);
  return { frames: n };
}
