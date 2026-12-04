import { afterEach, describe, expect, it, vi } from "vitest";

import { navigateOrLoad } from "@/lib/hard-navigate";

describe("navigateOrLoad", () => {
  afterEach(() => vi.useRealTimers());

  it("loads the page directly when in-app navigation never arrives", () => {
    vi.useFakeTimers();
    const load = vi.fn();
    const go = vi.fn();
    navigateOrLoad(go, "/goals", 700, load);
    expect(go).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(700);
    expect(load).toHaveBeenCalledWith(new URL("/goals", window.location.href).toString());
  });

  it("does nothing more once the address already matches", () => {
    vi.useFakeTimers();
    const load = vi.fn();
    const here = window.location.pathname + window.location.search;
    navigateOrLoad(() => undefined, here, 700, load);
    vi.advanceTimersByTime(700);
    expect(load).not.toHaveBeenCalled();
  });
});
