import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const account = vi.hoisted(() => vi.fn());
vi.mock("@/lib/user-data", () => ({ getCurrentAccount: account }));
import { useHomeRewardPopup } from "./use-home-reward-popup";

beforeEach(() => { vi.useFakeTimers(); window.sessionStorage.clear(); account.mockReturnValue({ uid: "1000000" }); });
afterEach(() => { cleanup(); vi.useRealTimers(); });
describe("member reward popup sequence", () => {
  it("opens after login, not on ordinary navigation, and reopens after the next login", () => {
    const open = vi.fn();
    const first = renderHook(() => useHomeRewardPopup(open));
    act(() => { vi.advanceTimersByTime(700); });
    expect(open).toHaveBeenCalledWith("envelope");
    first.unmount();
    const second = renderHook(() => useHomeRewardPopup(open));
    act(() => { vi.advanceTimersByTime(700); });
    expect(open).toHaveBeenCalledTimes(1);
    second.unmount();
    window.sessionStorage.setItem("reward_popup_requested", "1");
    renderHook(() => useHomeRewardPopup(open));
    act(() => { vi.advanceTimersByTime(700); });
    expect(open).toHaveBeenCalledTimes(2);
  });
  it("does not automatically open a member reward for a signed-out visitor", () => {
    account.mockReturnValue(null);
    const open = vi.fn();
    const { result } = renderHook(() => useHomeRewardPopup(open));
    act(() => { vi.advanceTimersByTime(700); });
    expect(open).not.toHaveBeenCalled();
    expect(result.current).toBe(false);
  });
});
