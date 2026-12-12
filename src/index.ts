import "@logseq/libs";

const app = () => document.getElementById("app") as HTMLElement;

function open(): void {
  logseq.showMainUI({ autoFocus: true });
}

function close(): void {
  logseq.hideMainUI({ restoreEditingCursor: true });
}

function renderPlaceholder(): void {
  app().innerHTML = `
    <main style="position:fixed;inset:0;display:grid;place-items:center;background:#eef2f3;font:15px system-ui,sans-serif;color:#1d2a2e">
      <div style="text-align:center">
        <h1 style="font-weight:500;margin:0 0 8px">Journal Grid</h1>
        <p style="margin:0 0 16px;color:#56676c">Scaffold is running. Press Esc or the button to close.</p>
        <button id="jg-close" style="height:36px;padding:0 14px;border-radius:8px;border:1px solid #cfd9dc;background:#fff">Close</button>
      </div>
    </main>`;
  document.getElementById("jg-close")?.addEventListener("click", close);
}

async function main(): Promise<void> {
  renderPlaceholder();
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
  });
  logseq.provideModel({ openJournalGrid: open });
  logseq.App.registerUIItem("toolbar", {
    key: "journal-grid-btn",
    template: `<a class="button" data-on-click="openJournalGrid" title="Journal Grid"><span style="font-size:16px">▦</span></a>`,
  });
  logseq.App.registerCommandPalette(
    { key: "journal-grid-open", label: "Journal Grid: Open", keybinding: { mode: "global", binding: "mod+shift+j" } },
    async () => (logseq.isMainUIVisible ? close() : open()),
  );
}

logseq.ready(main).catch(console.error);
