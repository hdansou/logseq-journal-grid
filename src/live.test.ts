import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { liveReloader } from "./live";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function setup(o: { busy?: () => boolean; active?: () => boolean } = {}) {
  const reload = vi.fn(async () => {});
  const live = liveReloader(reload, { delay: 500, busy: o.busy ?? (() => false), active: o.active ?? (() => true) });
  return { reload, live };
}

describe("liveReloader", () => {
  it("coalesces a burst of changes into one reload after the delay", async () => {
    const { reload, live } = setup();
    live.poke();
    await vi.advanceTimersByTimeAsync(300);
    live.poke();
    live.poke();
    await vi.advanceTimersByTimeAsync(499);
    expect(reload).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("waits while a cell write is in flight, so a reload cannot undo an optimistic change", async () => {
    let busy = true;
    const { reload, live } = setup({ busy: () => busy });
    live.poke();
    await vi.advanceTimersByTimeAsync(1500);
    expect(reload).not.toHaveBeenCalled();
    busy = false;
    await vi.advanceTimersByTimeAsync(500);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("skips reloads while the panel is hidden and catches up on the next open", async () => {
    let active = false;
    const { reload, live } = setup({ active: () => active });
    live.poke();
    await vi.advanceTimersByTimeAsync(600);
    expect(reload).not.toHaveBeenCalled();
    active = true;
    await live.flush();
    expect(reload).toHaveBeenCalledTimes(1);
    await live.flush(); // nothing pending any more
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("runs one more reload when a change lands during a reload, never two at once", async () => {
    let release!: () => void;
    let running = 0;
    let maxRunning = 0;
    const reload = vi.fn(
      () =>
        new Promise<void>((r) => {
          running++;
          maxRunning = Math.max(maxRunning, running);
          release = () => {
            running--;
            r();
          };
        }),
    );
    const live = liveReloader(reload, { delay: 500, busy: () => false, active: () => true });
    live.poke();
    await vi.advanceTimersByTimeAsync(500);
    live.poke();
    await vi.advanceTimersByTimeAsync(500);
    expect(reload).toHaveBeenCalledTimes(1);
    release();
    await vi.advanceTimersByTimeAsync(0);
    expect(reload).toHaveBeenCalledTimes(2);
    release();
    await vi.advanceTimersByTimeAsync(0);
    expect(maxRunning).toBe(1);
  });

  it("stop cancels a pending reload", async () => {
    const { reload, live } = setup();
    live.poke();
    live.stop();
    await vi.advanceTimersByTimeAsync(1000);
    expect(reload).not.toHaveBeenCalled();
  });
});
