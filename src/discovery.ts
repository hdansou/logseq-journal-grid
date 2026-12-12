/**
 * Which properties are habit columns and which one is sleep, from the tags on the properties themselves.
 *
 * A plugin cannot create user properties, so the user makes them and tags them; matching is by `:db/ident`, which
 * survives renames. One row per (property, tag) pair comes back from DISCOVERY_QUERY.
 */

export interface Column {
  ident: string;
  title: string;
  bad: boolean;
}

export interface Discovery {
  columns: Column[];
  sleep: string | null;
  notices: string[];
}

export interface Tags {
  habit: string;
  badHabit: string;
  sleep: string;
}

/** [ident, title, type, order, tag title] */
export type PropRow = [string, string, string, string, string];

export const DISCOVERY_QUERY = `[:find ?i ?pt ?ty ?o ?tt
  :where [?p :logseq.property/type ?ty] [?p :db/ident ?i] [?p :block/title ?pt]
         [?p :block/tags ?t] [?t :block/title ?tt]
         [(get-else $ ?p :block/order "") ?o]]`;

interface Prop {
  ident: string;
  title: string;
  type: string;
  order: string;
  tags: Set<string>;
}

const byOrder = (a: Prop, b: Prop): number =>
  (a.order || "￿").localeCompare(b.order || "￿") || a.title.localeCompare(b.title);

export function discover(rows: PropRow[], tags: Tags): Discovery {
  const props = new Map<string, Prop>();
  for (const [ident, title, type, order, tag] of rows) {
    const p = props.get(ident) ?? { ident, title, type, order, tags: new Set<string>() };
    p.tags.add(tag.toLowerCase());
    props.set(ident, p);
  }
  const has = (p: Prop, tag: string) => p.tags.has(tag.toLowerCase());
  const notices: string[] = [];
  const habits: Prop[] = [];
  const sleeps: Prop[] = [];
  for (const p of props.values()) {
    if (has(p, tags.habit) || has(p, tags.badHabit)) {
      if (p.type === "checkbox") habits.push(p);
      else notices.push(`${p.title} is a ${p.type} property; habits must be checkboxes.`);
    }
    if (has(p, tags.sleep)) {
      if (p.type === "number") sleeps.push(p);
      else notices.push(`${p.title} is a ${p.type} property; sleep must be a number of hours.`);
    }
  }
  sleeps.sort(byOrder);
  for (const extra of sleeps.slice(1)) notices.push(`${extra.title} is also tagged #${tags.sleep}; using ${sleeps[0].title}.`);
  return {
    columns: habits.sort(byOrder).map((p) => ({ ident: p.ident, title: p.title, bad: has(p, tags.badHabit) })),
    sleep: sleeps[0]?.ident ?? null,
    notices,
  };
}

export type Loaded<T> = { ok: true; value: T } | { ok: false; value: T; error: string };

const EMPTY: Discovery = { columns: [], sleep: null, notices: [] };

/** A failed query must not make the columns vanish: keep the previous discovery and report the error. */
export async function loadDiscovery(
  query: () => Promise<PropRow[]>,
  tags: Tags,
  previous: Discovery | null,
): Promise<Loaded<Discovery>> {
  try {
    return { ok: true, value: discover((await query()) ?? [], tags) };
  } catch (e) {
    return { ok: false, value: previous ?? EMPTY, error: e instanceof Error ? e.message : String(e) };
  }
}
