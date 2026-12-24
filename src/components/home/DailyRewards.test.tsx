import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const calls = vi.hoisted(() => ({ load: vi.fn(), claim: vi.fn(), start: vi.fn(), submit: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/rewards.functions", () => ({ loadMyRewards: calls.load, claimMyReward: calls.claim, startMyRewardTask: calls.start, submitMyRewardTask: calls.submit }));
vi.mock("@/lib/user-data", () => ({ refreshBalanceFromDb: vi.fn() }));
import { DailyRewards } from "./DailyRewards";

function mount(taskRequired: boolean) {
  calls.load.mockResolvedValue({
    settings: [{ reward_type: "egg", enabled: true, animation_enabled: true, egg_count: 8, task_required: taskRequired, task_description: "Complete your deposit task", verification_method: "verified_deposit" }],
    customTasks: [], summary: { recent: [], account: { uid: "1000000", nickname: "Test member" } },
  });
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}><DailyRewards start="egg" onClose={vi.fn()} /></QueryClientProvider>);
}

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  calls.claim.mockRejectedValue(new Error("Claim declined by server"));
  calls.start.mockRejectedValue(new Error("Task declined by server"));
  window.matchMedia = vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() });
});

describe("ZIP egg selection and secure Claim flow", () => {
  it("selects an egg without crediting a reward, and sends Claim only when Claim is pressed", async () => {
    mount(false);
    const egg = await screen.findByRole("button", { name: "Golden egg 2" });
    await waitFor(() => expect(egg).toBeEnabled());
    fireEvent.click(egg);
    expect(egg).toHaveAttribute("aria-pressed", "true");
    expect(calls.claim).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "দাবি" }));
    await waitFor(() => expect(calls.claim).toHaveBeenCalledTimes(1));
    expect(calls.claim).toHaveBeenCalledWith({ data: { rewardType: "egg", requestId: expect.any(String), taskSessionId: null } });
  });
  it("opens the required task on egg selection and never claims an unverified reward", async () => {
    mount(true);
    const egg = await screen.findByRole("button", { name: "Golden egg 3" });
    await waitFor(() => expect(egg).toBeEnabled());
    fireEvent.click(egg);
    await waitFor(() => expect(calls.start).toHaveBeenCalledWith({ data: { rewardType: "egg" } }, expect.objectContaining({ client: expect.any(QueryClient) })));
    expect(calls.claim).not.toHaveBeenCalled();
  });
});
