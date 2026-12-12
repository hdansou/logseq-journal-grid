/** The frame around a view: month navigation, title, close, and the notice line. */
import { nextMonth, prevMonth, type Month } from "../month";
import { esc, monthTitle, shortMonth } from "./common";

export interface ShellUi {
  month: Month;
  notices: string[];
  error: string | null;
  docked: boolean;
  view: View;
}

export type View = "grid" | "calendar";

export function renderShell(ui: ShellUi, body: string): string {
  const prev = shortMonth(prevMonth(ui.month));
  const next = shortMonth(nextMonth(ui.month));
  const lines = [...(ui.error ? [`Couldn’t refresh: ${ui.error}. Showing the last data.`] : []), ...ui.notices];
  return `<header class="bar">
      <nav class="months" aria-label="Month">
        <button data-action="prev" aria-label="Previous month">‹ ${prev}</button>
        <button data-action="next" aria-label="Next month">${next} ›</button>
      </nav>
      <div class="views" role="group" aria-label="View">
        <button data-action="view" data-view="grid" aria-pressed="${ui.view === "grid"}">Grid</button>
        <button data-action="view" data-view="calendar" aria-pressed="${ui.view === "calendar"}">Calendar</button>
      </div>
      <div class="tools">
        <button data-action="today">Today</button>
        <button data-action="dock" aria-label="${ui.docked ? "Full screen" : "Dock to the right"}" title="${ui.docked ? "Full screen" : "Dock to the right"}">${ui.docked ? "⤢" : "⤡"}</button>
        <button data-action="close" aria-label="Close Journal Grid">✕</button>
      </div>
    </header>
    <h1>${esc(monthTitle(ui.month))}</h1>
    <div class="scroller">${body}</div>
    <footer class="notices" role="status">${lines.map((l) => `<span>${esc(l)}</span>`).join("")}
      <span class="keys">j k day · h l habit · space log · t today · [ ] month · v view · enter open · esc close</span>
    </footer>`;
}
