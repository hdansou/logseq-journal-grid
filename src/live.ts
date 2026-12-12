/**
 * Live updates: DB.onChanged fires for every transaction, so changes are coalesced into one reload after `delay`.
 * A reload waits while a cell write is in flight (it could read the old value and undo the optimistic update), is
 * skipped while the panel is hidden (flush() catches up on open), and never runs twice at once.
 */
export interface LiveOpts {
  delay: number;
  /** True while a cell write is in flight. */
  busy: () => boolean;
  /** True while the panel is visible. */
  active: () => boolean;
}

export function liveReloader(reload: () => Promise<void>, o: LiveOpts) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let dirty = false;
  let running: Promise<void> | null = null;

  const schedule = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(fire, o.delay);
  };

  async function run(): Promise<void> {
    if (running) return; // the reload in progress re-checks `dirty` when it ends
    while (dirty) {
      dirty = false;
      running = reload().catch(() => {}); // reload reports its own errors in the view
      await running;
      running = null;
    }
  }

  function fire(): void {
    timer = null;
    if (!o.active()) return; // stays dirty for flush()
    if (o.busy()) return schedule();
    void run();
  }

  return {
    poke(): void {
      dirty = true;
      schedule();
    },
    /** Run a pending reload now (on open). */
    async flush(): Promise<void> {
      if (timer) clearTimeout(timer);
      timer = null;
      if (running) await running;
      await run();
    },
    stop(): void {
      if (timer) clearTimeout(timer);
      timer = null;
      dirty = false;
    },
  };
}
