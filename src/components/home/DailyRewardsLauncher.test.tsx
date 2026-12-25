import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DailyRewardsLauncher } from "./DailyRewardsLauncher";
vi.mock("@tanstack/react-router", () => ({ Link: ({ children }: { children: React.ReactNode }) => <a href="/promotion">{children}</a> }));
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });
function mount() { return render(<DailyRewardsLauncher featured={[]} events={[]} onOpen={vi.fn()} onPlay={vi.fn()} />); }
describe("floating reward rotation", () => {
  it("automatically rotates and manual browsing stops rotation", () => {
    vi.useFakeTimers(); mount();
    expect(screen.getByRole("button", { name: "বিশেষ গেম" })).toBeVisible();
    act(() => { vi.advanceTimersByTime(1800); });
    expect(screen.getByRole("button", { name: "ইভেন্ট" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "পরের শর্টকাট" }));
    expect(screen.getByRole("button", { name: "সোনার ডিম" })).toBeVisible();
    act(() => { vi.advanceTimersByTime(5400); });
    expect(screen.getByRole("button", { name: "সোনার ডিম" })).toBeVisible();
  });
  it("does not automatically rotate with reduced motion", () => {
    vi.spyOn(window, "matchMedia").mockImplementation((query) => ({ matches: true, media: query, onchange: null, addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn() }));
    vi.useFakeTimers(); mount(); act(() => { vi.advanceTimersByTime(5400); });
    expect(screen.getByRole("button", { name: "বিশেষ গেম" })).toBeVisible();
  });
});
