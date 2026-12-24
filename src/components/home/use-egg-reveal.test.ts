import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { eggRevealDuration, useEggReveal } from "./use-egg-reveal";

beforeEach(() => vi.useFakeTimers());
afterEach(() => { cleanup(); vi.useRealTimers(); });
describe("source hammer and staged egg opening", () => {
  it("hits at 720ms, removes the hammer at 900ms and opens the other eggs sequentially", () => {
    const { result } = renderHook(() => useEggReveal(true, 2, 8, true));
    expect(result.current.hitting).toBe(true);
    act(() => { vi.advanceTimersByTime(719); });
    expect(result.current.opened).toEqual([]);
    act(() => { vi.advanceTimersByTime(1); });
    expect(result.current.opened).toEqual([2]);
    act(() => { vi.advanceTimersByTime(180); });
    expect(result.current.hitting).toBe(false);
    act(() => { vi.advanceTimersByTime(550); });
    expect(result.current.opened).toEqual([2, 0]);
    act(() => { vi.advanceTimersByTime(110); });
    expect(result.current.opened).toEqual([2, 0, 1]);
    act(() => { vi.advanceTimersByTime(660); });
    expect(result.current.opened).toHaveLength(8);
    expect(eggRevealDuration(8)).toBe(3720);
  });
  it("never cracks before the successful claim and clears timers when closed", () => {
    const { result, rerender, unmount } = renderHook(({ active }) => useEggReveal(active, 1, 8, true), { initialProps: { active: false } });
    act(() => { vi.advanceTimersByTime(4000); });
    expect(result.current.opened).toEqual([]);
    rerender({ active: true });
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
  it("reveals immediately without a hammer for reduced-motion visitors", () => {
    const { result } = renderHook(() => useEggReveal(true, 1, 8, false));
    expect(result.current.opened).toHaveLength(8);
    expect(result.current.hitting).toBe(false);
  });
});
