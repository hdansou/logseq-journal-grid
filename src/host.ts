/**
 * Placing the plugin frame in Logseq: a docked strip on the right edge (beside other docked plugins, by the shared
 * dock order in dock.ts) or full screen. Ported from OutlineCanvas's mirror mode: the host layout reserves the strip,
 * so Logseq's right sidebar opens to the left of the grid instead of under it.
 *
 * The container is styled directly when the host is reachable (same-origin builds); Logseq ignores
 * setMainUIInlineStyle's position keys once `data-inited_layout` is set. Cross-origin, every host read is caught and
 * the fallback is setMainUIInlineStyle plus the :has() rule from provideStyle, which needs no DOM access.
 */
import { DOCK_SEQ_ATTR, dockRulePrefix, framesBefore, neighbourOffset, nextSeq, type DockFrame } from "./dock";

export const DOCK_WIDTH_VW = 40;
const STYLE_KEY = "journal-grid-host";

export function containerStyle(docked: boolean, offsetPx: number, widthVw: number): Record<string, string> {
  return docked
    ? { position: "fixed", zIndex: "999", top: "0", right: offsetPx ? `${offsetPx}px` : "0", left: "auto", width: `${widthVw}vw`, height: "100vh" }
    : { position: "fixed", zIndex: "999", top: "0", left: "0", right: "auto", width: "100vw", height: "100vh" };
}

export function hostCss(pluginId: string, docked: boolean, offsetPx: number, rank: number, widthVw: number): string {
  const own = `${widthVw}vw`;
  const width = offsetPx ? `calc(${offsetPx}px + ${own})` : own;
  const has = `${dockRulePrefix(rank)} body:has(.lsp-iframe-sandbox-container.visible[data-pid="${pluginId}"])`;
  const reserve = docked
    ? `${has} #app-container-wrapper { margin-right: ${width} !important; transition: margin-right 0.2s ease; }
       ${has} [title^="Toggle right sidebar"] { visibility: hidden !important; }`
    : "";
  return `.journal-grid-btn { display: flex; align-items: center; }\n${reserve}`;
}

// --- host DOM glue (not unit-tested: needs Logseq's page; covered by the live pass) ---

const pluginId = (): string => (logseq as { baseInfo?: { id?: string } }).baseInfo?.id ?? "";

function own(): HTMLElement | null {
  try {
    const id = pluginId();
    const el = id ? parent.document.querySelector<HTMLElement>(`.lsp-iframe-sandbox-container[data-pid="${id}"]`) : null;
    return el ?? (window.frameElement?.parentElement as HTMLElement | null) ?? null;
  } catch {
    return null;
  }
}

function containers(): HTMLElement[] {
  try {
    return [...parent.document.querySelectorAll<HTMLElement>(".lsp-iframe-sandbox-container")];
  } catch {
    return [];
  }
}

function frames(): DockFrame[] {
  return containers().map((el) => {
    const r = el.getBoundingClientRect();
    return { pid: el.dataset.pid ?? "", visible: el.classList.contains("visible"), seq: parseSeq(el.getAttribute(DOCK_SEQ_ATTR)), left: r.left, right: r.right };
  });
}

/** Another plugin's dock stamp, read as a finite number or unstamped: a NaN would make the dock order meaningless. */
export function parseSeq(s: string | null): number | null {
  if (s === null) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

const kebab = (k: string) => k.replace(/([A-Z])/g, "-$1").toLowerCase();

let docked = true;
let offset = 0;
let rank = 0;
let watch: { stop(): void } | null = null;

export const isDocked = (): boolean => docked;

function measure(): boolean {
  let viewport: number;
  try {
    viewport = parent.innerWidth;
  } catch {
    return false;
  }
  const before = framesBefore(frames(), pluginId());
  const next = neighbourOffset(before, viewport);
  const changed = next !== offset || before.length !== rank;
  offset = next;
  rank = before.length;
  return changed;
}

function paint(): void {
  logseq.provideStyle({ key: STYLE_KEY, style: hostCss(pluginId(), docked, offset, rank, DOCK_WIDTH_VW) });
  const style = containerStyle(docked, offset, DOCK_WIDTH_VW);
  const el = own();
  if (!el) {
    logseq.setMainUIInlineStyle(style);
    return;
  }
  if (el.dataset.inited_layout) delete el.dataset.inited_layout;
  for (const [k, v] of Object.entries(style)) el.style.setProperty(kebab(k), v, "important");
}

function startWatch(): void {
  const el = own();
  if (watch || !el) return;
  el.setAttribute(DOCK_SEQ_ATTR, String(nextSeq(frames())));
  const onChange = () => {
    if (measure() && logseq.isMainUIVisible && docked) paint();
  };
  try {
    const Observer = (parent as unknown as typeof globalThis).MutationObserver;
    const attrs = new Observer(onChange);
    const seen = new Set<Element>();
    const follow = () => {
      for (const c of containers()) {
        if (c === el || seen.has(c)) continue;
        seen.add(c);
        attrs.observe(c, { attributes: true, attributeFilter: ["class", "style", DOCK_SEQ_ATTR] });
      }
    };
    const added = new Observer(() => (follow(), onChange()));
    follow();
    added.observe(parent.document.body, { childList: true });
    if (el.parentElement && el.parentElement !== parent.document.body) added.observe(el.parentElement, { childList: true });
    parent.addEventListener("resize", onChange);
    watch = {
      stop: () => {
        attrs.disconnect();
        added.disconnect();
        parent.removeEventListener("resize", onChange);
      },
    };
  } catch {
    watch = null; // cross-origin: dock at the edge without following neighbours
  }
}

function stopWatch(): void {
  watch?.stop();
  watch = null;
  own()?.removeAttribute(DOCK_SEQ_ATTR);
  offset = 0;
  rank = 0;
}

/** Apply the current mode: take a place in the dock order when docked, give it up in full screen. */
export function place(): void {
  if (docked) {
    startWatch();
    measure();
  } else stopWatch();
  paint();
}

export function toggleDocked(): void {
  docked = !docked;
  place();
}

/** On close: give up the dock place. The :has() rule stops matching once the frame loses .visible. */
export function release(): void {
  stopWatch();
}
