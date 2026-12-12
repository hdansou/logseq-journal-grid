import { describe, expect, it, vi } from "vitest";
import { THEME_TOKENS, themeVars, watchTheme, type ThemeDeps } from "./theme";

describe("themeVars", () => {
  it("maps host tokens onto the grid's own, first source that resolves wins", () => {
    const v = themeVars({ "--ls-primary-background-color": "#fff", "--background": "", "--ls-primary-text-color": "#222", "--ls-active-primary-color": "#06c" });
    expect(v["--bg"]).toBe("#fff");
    expect(v["--tile"]).toBe("#fff");
    expect(v["--ink"]).toBe("#222");
    expect(v["--accent"]).toBe("#06c");
  });

  it("wraps shui channel tokens (bare H S% L%) in hsl()", () => {
    const v = themeVars({ "--background": "0 0% 100%", "--primary": "hsl(200 50% 40%)" });
    expect(v["--bg"]).toBe("hsl(0 0% 100%)");
    expect(v["--accent"]).toBe("hsl(200 50% 40%)");
  });

  it("leaves out what the theme doesn't define, so the stylesheet's palette applies", () => {
    const v = themeVars({ "--ls-primary-text-color": "#222" });
    expect(Object.keys(v)).toEqual(["--ink"]);
  });

  it("uses a theme's own greens and reds for good and bad habits when it has them", () => {
    const v = themeVars({ "--ink-green": "#2a8", "--ink-red": "#c43", "--ink-green-text": "#175", "--ink-red-text": "#922" });
    expect([v["--good"], v["--bad"], v["--good-ink"], v["--bad-ink"]]).toEqual(["#2a8", "#c43", "#175", "#922"]);
  });

  it("appends a system fallback to a bare host font family (webfonts don't load in the frame)", () => {
    expect(themeVars({ "--ls-font-family": "Inter" })["--font"]).toBe('Inter, system-ui, -apple-system, "Segoe UI", sans-serif');
    expect(themeVars({ "--ls-font-family": "Charter, serif" })["--font"]).toBe("Charter, serif");
  });

  it("asks the host for every source token once", () => {
    expect(new Set(THEME_TOKENS).size).toBe(THEME_TOKENS.length);
    expect(THEME_TOKENS).toContain("--ls-secondary-background-color");
  });
});

describe("watchTheme", () => {
  function setup(vals: Record<string, string>, mode = "light") {
    const later: Array<() => void> = [];
    let onMode: (e: { mode: string }) => void = () => {};
    let onTheme: () => void = () => {};
    const deps: ThemeDeps = {
      later: (fn) => void later.push(fn),
      resolveThemeCssPropsVals: vi.fn(async () => vals),
      getUserConfigs: async () => ({ preferredThemeMode: mode }),
      onThemeModeChanged: (cb) => void (onMode = cb),
      onThemeChanged: (cb) => void (onTheme = cb),
    };
    const props = new Map<string, string>();
    const root = {
      dataset: {} as Record<string, string>,
      style: { setProperty: (k: string, v: string) => void props.set(k, v), removeProperty: (k: string) => void props.delete(k) },
    };
    return { deps, root, props, later, fire: { mode: (m: string) => onMode({ mode: m }), theme: () => onTheme() } };
  }

  it("applies the host's mode and tokens on start", async () => {
    const s = setup({ "--ls-primary-text-color": "#222" }, "dark");
    await watchTheme(s.deps, s.root);
    expect(s.root.dataset.theme).toBe("dark");
    expect(s.props.get("--ink")).toBe("#222");
  });

  it("drops tokens the new theme no longer defines", async () => {
    const s = setup({ "--ls-primary-text-color": "#222", "--ls-active-primary-color": "#06c" });
    await watchTheme(s.deps, s.root);
    (s.deps.resolveThemeCssPropsVals as ReturnType<typeof vi.fn>).mockResolvedValue({ "--ls-primary-text-color": "#eee" });
    s.fire.theme();
    await Promise.resolve();
    await Promise.resolve();
    expect(s.props.get("--ink")).toBe("#eee");
    expect(s.props.has("--accent")).toBe(false);
  });

  it("re-reads after a theme or mode change, again after delays (the stylesheet loads late)", async () => {
    const s = setup({});
    await watchTheme(s.deps, s.root);
    s.fire.mode("dark");
    expect(s.root.dataset.theme).toBe("dark");
    expect(s.later.length).toBe(2);
    s.fire.theme();
    expect(s.later.length).toBe(4);
  });
});
