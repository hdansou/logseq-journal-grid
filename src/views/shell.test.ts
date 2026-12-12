import { describe, expect, it } from "vitest";
import { renderShell } from "./shell";

const DEC = { year: 2026, month: 12 };

describe("renderShell", () => {
  it("labels month navigation with the neighbouring months", () => {
    const html = renderShell({ month: DEC, notices: [], error: null }, "");
    expect(html).toContain("‹ Nov");
    expect(html).toContain("Jan ›");
  });

  it("keeps the body and reports a failed refresh without hiding the data", () => {
    const html = renderShell({ month: DEC, notices: [], error: "db closed" }, "<p>rows</p>");
    expect(html).toContain("<p>rows</p>");
    expect(html).toContain("Couldn’t refresh: db closed. Showing the last data.");
  });

  it("escapes notices, which can carry property names", () => {
    const html = renderShell({ month: DEC, notices: ["<b>x</b> is a number property"], error: null }, "");
    expect(html).toContain("&lt;b&gt;x&lt;/b&gt; is a number property");
  });
});
