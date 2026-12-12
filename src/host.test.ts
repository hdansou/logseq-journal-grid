import { describe, expect, it } from "vitest";
import { containerStyle, hostCss, parseSeq } from "./host";

const PID = "logseq-plugin-journal-grid";

describe("containerStyle", () => {
  it("docks as a full-height strip on the right edge", () => {
    expect(containerStyle(true, 0, 40)).toMatchObject({ position: "fixed", top: "0", right: "0", left: "auto", width: "40vw", height: "100vh" });
  });
  it("sits left of the plugins docked before it", () => {
    expect(containerStyle(true, 480, 40).right).toBe("480px");
  });
  it("covers the viewport in full screen", () => {
    expect(containerStyle(false, 480, 40)).toMatchObject({ left: "0", right: "auto", width: "100vw", height: "100vh" });
  });
});

describe("hostCss", () => {
  it("reserves the strip on the app wrapper only while this plugin's frame is visible and docked", () => {
    const css = hostCss(PID, true, 0, 0, 40);
    expect(css).toContain(`:root body:has(.lsp-iframe-sandbox-container.visible[data-pid="${PID}"]) #app-container-wrapper`);
    expect(css).toContain("margin-right: 40vw !important");
  });
  it("adds the offset of the frames before it and one :root per frame (the shared dock order)", () => {
    const css = hostCss(PID, true, 480, 1, 40);
    expect(css).toContain(":root:root body:has(");
    expect(css).toContain("margin-right: calc(480px + 40vw) !important");
  });
  it("reserves nothing in full screen", () => {
    expect(hostCss(PID, false, 0, 0, 40)).not.toContain("margin-right");
  });
  it("keeps the toolbar button aligned either way", () => {
    expect(hostCss(PID, false, 0, 0, 40)).toContain(".journal-grid-btn");
  });
});

describe("parseSeq", () => {
  // Another plugin's stamp is outside our control; a NaN would make the whole dock order meaningless.
  it("reads a dock stamp as a finite number, anything else as unstamped", () => {
    expect(parseSeq("3")).toBe(3);
    expect(parseSeq(null)).toBeNull();
    expect(parseSeq("abc")).toBeNull();
    expect(parseSeq("Infinity")).toBeNull();
  });
});
