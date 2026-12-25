import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { EnglishLanguage } from "@/test/EnglishLanguage";

const calls = vi.hoisted(() => ({ load: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@tanstack/react-router", () => ({ Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a> }));
vi.mock("@/lib/rewards.functions", () => ({ loadMyRewards: calls.load }));
vi.mock("./DailyRewards", () => ({ DailyRewards: ({ start, extraOnly, onClose }: { start: string; extraOnly: boolean; onClose: () => void }) => <div data-testid="gift-popup">{start} {extraOnly ? "extra" : "regular"}<button onClick={onClose}>Close gift</button></div> }));
import { PromoPopups } from "./PromoPopups";

const egg = { id: "gift-egg", enabled: true, task_type: "free", reward_type: "egg", reward_amount: 10 };
function mount(tasks = [egg]) {
  calls.load.mockResolvedValue({ customTasks: tasks });
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><PromoPopups /></QueryClientProvider>);
}
afterEach(cleanup);
beforeEach(() => vi.clearAllMocks());

describe("extra gift notifications in Rewards & coupons", () => {
  it("uses the homepage's English choice for the notification and selectable Free gifts", async () => {
    calls.load.mockResolvedValue({ customTasks: [egg, { ...egg, id: "second-egg" }] });
    render(<EnglishLanguage><QueryClientProvider client={new QueryClient()}><PromoPopups /></QueryClientProvider></EnglishLanguage>);
    fireEvent.click(await screen.findByRole("button", { name: "Free reward notifications" }));
    const gifts = screen.getAllByRole("button", { name: "Claim extra Golden Egg" });
    expect(gifts).toHaveLength(2);
    expect(gifts[0]).not.toHaveTextContent("10");
    expect(screen.getByRole("heading", { name: "Your extra Free rewards" })).toBeVisible();
    expect(screen.queryByText("আপনার অতিরিক্ত ফ্রি পুরস্কার")).not.toBeInTheDocument();
  });
  it("keeps gifts inside the offers screen and hides the amount before claim", async () => {
    mount();
    await screen.findByRole("button", { name: "ফ্রি পুরস্কারের নোটিফিকেশন" });
    expect(screen.queryByText("আপনার অতিরিক্ত ফ্রি পুরস্কার")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "পুরস্কার ও কুপন" }));
    const gift = await screen.findByRole("button", { name: "অতিরিক্ত গোল্ডেন এগ দাবি করুন" });
    expect(gift).not.toHaveTextContent("10");
    fireEvent.click(gift);
    expect(await screen.findByTestId("gift-popup")).toHaveTextContent("egg extra");
    await waitFor(() => expect(screen.queryByRole("button", { name: "Close offers" })).not.toBeInTheDocument());
  });
  it("opens the original gift popup directly from a single notification", async () => {
    mount();
    fireEvent.click(await screen.findByRole("button", { name: "ফ্রি পুরস্কারের নোটিফিকেশন" }));
    expect(await screen.findByTestId("gift-popup")).toHaveTextContent("egg extra");
    expect(screen.queryByRole("button", { name: "Close offers" })).not.toBeInTheDocument();
  });
  it("lets the member choose when several gifts are available", async () => {
    mount([egg, { ...egg, id: "gift-envelope", reward_type: "envelope", reward_amount: 25 }]);
    fireEvent.click(await screen.findByRole("button", { name: "ফ্রি পুরস্কারের নোটিফিকেশন" }));
    expect(screen.getByRole("button", { name: "অতিরিক্ত গোল্ডেন এগ দাবি করুন" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "অতিরিক্ত লাল খাম দাবি করুন" }));
    expect(await screen.findByTestId("gift-popup")).toHaveTextContent("envelope extra");
  });
  it("does not show a gift notification for ordinary or disabled assignments", async () => {
    mount([{ ...egg, task_type: "deposit" }, { ...egg, enabled: false }]);
    fireEvent.click(screen.getByRole("button", { name: "পুরস্কার ও কুপন" }));
    fireEvent.click(screen.getByRole("button", { name: "পুরস্কারের নোটিফিকেশন" }));
    expect(await screen.findByText("এখন কোনো অতিরিক্ত ফ্রি পুরস্কার নেই")).toBeVisible();
    expect(screen.queryByRole("button", { name: "ফ্রি পুরস্কারের নোটিফিকেশন" })).not.toBeInTheDocument();
  });
});