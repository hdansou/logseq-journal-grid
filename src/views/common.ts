import type { Month } from "../month";

const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** Journal text is user content: escape everything that enters an HTML string. */
export const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ENTITIES[c]);

const NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export const monthName = (m: Month): string => NAMES[m.month - 1];

/** "December ’26", as in the prototype. */
export const monthTitle = (m: Month): string => `${monthName(m)} ’${String(m.year).slice(-2)}`;

export const shortMonth = (m: Month): string => monthName(m).slice(0, 3);
