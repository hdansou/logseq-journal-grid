import { describe, expect, it } from "vitest";
import { renderShell } from "./shell";

const DEC = { year: 2026, month: 12 };

describe("renderShell", () => {
  it("labels month navigation with the neighbouring months", () => {
    const html = renderShell({ month: DEC, notices: [], error: null, docked: true, view: "grid" }, "");
    expect(html).toContain("‹ Nov");
    expect(html).toContain("Jan ›");
  });

  it("keeps the body and reports a failed refresh without hiding the data", () => {
    const html = renderShell({ month: DEC, notices: [], error: "db closed", docked: true, view: "grid" }, "<p>rows</p>");
    expect(html).toContain("<p>rows</p>");
    expect(html).toContain("Couldn’t refresh: db closed. Showing the last data.");
  });

  it("escapes notices, which can carry property names", () => {
    const html = renderShell({ month: DEC, notices: ["<b>x</b> is a number property"], error: null, docked: true, view: "grid" }, "");
    expect(html).toContain("&lt;b&gt;x&lt;/b&gt; is a number property");
  });

  it("offers full screen when docked and docking when full screen", () => {
    expect(renderShell({ month: DEC, notices: [], error: null, docked: true, view: "grid" }, "")).toContain('data-action="dock" aria-label="Full screen"');
    expect(renderShell({ month: DEC, notices: [], error: null, docked: false, view: "grid" }, "")).toContain('data-action="dock" aria-label="Dock to the right"');
  });

  it("toggles between grid and calendar, marking the current one", () => {
    const html = renderShell({ month: DEC, notices: [], error: null, docked: true, view: "calendar" }, "");
    expect(html).toContain('data-action="view" data-view="grid" aria-pressed="false"');
    expect(html).toContain('data-action="view" data-view="calendar" aria-pressed="true"');
  });
});
