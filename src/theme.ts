/**
 * Follow the theme loaded in Logseq. The plugin frame inherits none of the host's CSS, and a marketplace install is
 * cross-origin, so the host's computed tokens are asked for through `resolveThemeCssPropsVals` and copied onto the
 * grid's own variables; whatever a theme doesn't define keeps the stylesheet's palette (styles.css). Ported from
 * Planner's src/ui/theme.ts. No SDK import: index.ts passes the calls in, so this stays unit-testable.
 */

/** shui tokens are bare `H S% L%` channels and must be wrapped in hsl(); everything else is a ready colour. */
const SHUI: ReadonlySet<string> = new Set(["--background", "--foreground", "--muted-foreground", "--border", "--input", "--primary"]);

const FONT_FALLBACK = 'system-ui, -apple-system, "Segoe UI", sans-serif';
const GENERIC_FONT = /(^|,)\s*(serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-[a-z-]+)\s*$/;

/** Grid token → host tokens, first that resolves wins. */
const MAP: ReadonlyArray<readonly [string, readonly string[]]> = [
  ["--bg", ["--background", "--ls-primary-background-color"]],
  ["--tile", ["--background", "--ls-primary-background-color"]],
  ["--panel", ["--ls-secondary-background-color"]],
  ["--ink", ["--foreground", "--ls-primary-text-color"]],
  ["--muted", ["--muted-foreground", "--ls-secondary-text-color"]],
  ["--line", ["--border", "--ls-border-color"]],
  ["--tile-line", ["--input", "--ls-border-color"]],
  ["--accent", ["--primary", "--ls-active-primary-color"]],
  // Themes with a semantic palette (Inkwell) get their own greens and reds; others keep the grid's.
  ["--good", ["--ink-green"]],
  ["--bad", ["--ink-red"]],
  ["--good-ink", ["--ink-green-text"]],
  ["--bad-ink", ["--ink-red-text"]],
  ["--font", ["--ls-font-family"]],
];

export const THEME_TOKENS: string[] = [...new Set(MAP.flatMap(([, sources]) => sources))];

const resolved = (v: string | undefined): v is string => typeof v === "string" && v.trim() !== "";

/** Pure: host values → grid variables. Unresolved tokens are left out so the stylesheet default applies. */
export function themeVars(vals: Record<string, string | undefined>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, sources] of MAP) {
    const src = sources.find((s) => resolved(vals[s]));
    if (!src) continue;
    const v = vals[src]!.trim();
    out[name] = SHUI.has(src) && !/^(#|rgb|hsl|oklch|color)/.test(v) ? `hsl(${v})` : v;
  }
  if (out["--font"] !== undefined && !GENERIC_FONT.test(out["--font"])) out["--font"] = `${out["--font"]}, ${FONT_FALLBACK}`;
  return out;
}

export interface ThemeDeps {
  later(fn: () => void, ms: number): void;
  resolveThemeCssPropsVals(names: string[]): Promise<Record<string, string | undefined> | null | undefined>;
  getUserConfigs(): Promise<{ preferredThemeMode?: string } | null | undefined>;
  onThemeModeChanged(cb: (e: { mode: string }) => void): void;
  onThemeChanged(cb: () => void): void;
}

interface Root {
  dataset: Record<string, string | undefined>;
  style: { setProperty(k: string, v: string): void; removeProperty(k: string): void };
}

/** The host fires theme-changed as it injects the new stylesheet and the frame can't see it finish loading. */
const RERESOLVE_DELAYS_MS = [250, 1000];

/** Applies the host's mode and tokens now, and again on every mode or theme change. */
export async function watchTheme(deps: ThemeDeps, root: Root): Promise<void> {
  let latest = 0;
  const apply = async () => {
    const call = ++latest;
    const next = themeVars((await deps.resolveThemeCssPropsVals(THEME_TOKENS)) ?? {});
    if (call !== latest) return; // a newer read owns the result
    for (const [name] of MAP) root.style.removeProperty(name);
    for (const [name, v] of Object.entries(next)) root.style.setProperty(name, v);
  };
  const again = () => {
    void apply();
    for (const ms of RERESOLVE_DELAYS_MS) deps.later(() => void apply(), ms);
  };
  deps.onThemeModeChanged(({ mode }) => {
    root.dataset.theme = mode === "dark" ? "dark" : "light";
    again();
  });
  deps.onThemeChanged(again);
  root.dataset.theme = (await deps.getUserConfigs())?.preferredThemeMode === "dark" ? "dark" : "light";
  await apply();
}
