import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

const calls = vi.hoisted(() => ({ load: vi.fn(), claim: vi.fn(), start: vi.fn(), submit: vi.fn(), download: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@tanstack/react-router", () => ({ Link: ({ children, to, ...props }: { children: ReactNode; to: string }) => <a href={to} {...props}>{children}</a> }));
vi.mock("@/lib/rewards.functions", () => ({ loadMyRewards: calls.load, claimMyReward: calls.claim, startMyRewardTask: calls.start, submitMyRewardTask: calls.submit, requestMyRewardRuleReview: vi.fn() }));
vi.mock("@/lib/user-data", () => ({ refreshBalanceFromDb: vi.fn() }));
vi.mock("@/hooks/use-app-download", () => ({ useAppDownload: () => ({ download: calls.download, pending: false }) }));
import { DailyRewards } from "./DailyRewards";
import type { RewardCriteria } from "@/lib/turnover";

function mount(taskRequired: boolean, game: "egg" | "envelope" = "egg", criteria?: RewardCriteria, extraOnly = false, assigned = false) {
  calls.load.mockResolvedValue({
    settings: [{ reward_type: game, enabled: true, animation_enabled: true, egg_count: 8, task_required: taskRequired, task_description: "Complete your deposit task", verification_method: "verified_deposit" }],
    customTasks: assigned ? [{ id: "00000000-0000-4000-8000-000000000010", user_id: "00000000-0000-4000-8000-000000000003", reward_type: game, task_type: "free", target_value: 1, reward_amount: 10, enabled: true, expires_at: null, repeat_mode: "once" }] : [], summary: { recent: [], account: { uid: "1000000", nickname: "Test member" } },
    criteria: criteria ? [criteria] : [],
  });
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}><DailyRewards start={game} onClose={vi.fn()} extraOnly={extraOnly} /></QueryClientProvider>);
}

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  calls.claim.mockRejectedValue(new Error("Claim declined by server"));
  calls.start.mockRejectedValue(new Error("Task declined by server"));
  window.matchMedia = vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() });
});

const base: RewardCriteria = { reward_type: "egg", eligible: false, deposit: 0, referrals: 0, turnover: 0, bet: 0, app_download: false, missing: [], mode: "all", period: "daily", personal_task: false, requirements: [] };

describe("source-project Claim-to-arm flow", () => {
  it("opens the extra Free egg ticket without deposit criteria and submits the owned session", async () => {
    const id = "00000000-0000-4000-8000-000000000011";
    calls.start.mockResolvedValue({ id, reward_type: "egg", custom_task_id: "00000000-0000-4000-8000-000000000010", task_type: "free", target_value: 1, progress: 1, fixed_reward: 10, status: "verified", verification_method: "automatic", referral_requirement: "signup", referral_min_deposit: 0 });
    mount(true, "egg", { ...base, missing: ["deposit"] }, true, true);
    const claim = await screen.findByRole("button", { name: "দাবি" });
    await waitFor(() => expect(claim).toBeEnabled());
    fireEvent.click(claim);
    const ticket = await screen.findByTestId("reward-task-dialog");
    expect(ticket).toHaveTextContent("আপনার জন্য একটি ফ্রি পুরস্কার প্রস্তুত আছে");
    expect(screen.queryByTestId("reward-criteria-dialog")).not.toBeInTheDocument();
    expect(calls.claim).not.toHaveBeenCalled();
    fireEvent.click(await within(ticket).findByRole("button", { name: "পুরস্কার নিন" }));
    fireEvent.click(screen.getByRole("button", { name: "দাবি" }));
    fireEvent.click(screen.getByRole("button", { name: "Golden egg 2" }));
    await waitFor(() => expect(calls.claim).toHaveBeenCalledWith({ data: { rewardType: "egg", requestId: expect.any(String), taskSessionId: id } }));
  });
  it("an assigned Free gift does not bypass ordinary reward criteria", async () => {
    mount(true, "egg", { ...base, missing: ["deposit"], requirements: [{ key: "deposit", done: false, target: 100, progress: 0, amount: 100, rule_key: "", title: "", url: "" }] }, false, true);
    const claim = await screen.findByRole("button", { name: "দাবি" });
    await waitFor(() => expect(claim).toBeEnabled());
    fireEvent.click(claim);
    await screen.findByTestId("reward-criteria-dialog");
    expect(calls.start).not.toHaveBeenCalled();
    expect(calls.claim).not.toHaveBeenCalled();
  });
  it("records the one-time app download from the ticket instead of crediting anything", async () => {
    mount(false, "egg", { ...base, missing: ["app_download"], requirements: [{ key: "app_download", done: false, target: 1, progress: 0, amount: 0, rule_key: "", title: "", url: "" }] });
    const claim = await screen.findByRole("button", { name: "দাবি" });
    await waitFor(() => expect(claim).toBeEnabled());
    fireEvent.click(claim);
    const ticket = await screen.findByTestId("reward-criteria-dialog");
    fireEvent.click(within(ticket).getByRole("button", { name: "ডাউনলোড" }));
    expect(calls.download).toHaveBeenCalledTimes(1);
    expect(calls.claim).not.toHaveBeenCalled();
  });
  it("does not arm or submit a claim when the verified deposit criterion is incomplete", async () => {
    mount(false, "egg", { ...base, reward_type: "egg", missing: ["deposit"], requirements: [{ key: "deposit", done: false, target: 100, progress: 0, amount: 100, rule_key: "", title: "", url: "" }] });
    const claim = await screen.findByRole("button", { name: "দাবি" });
    await waitFor(() => expect(claim).toBeEnabled());
    expect(screen.queryByText(/ক্লেইমের শর্ত/)).not.toBeInTheDocument();
    fireEvent.click(claim);
    const ticket = await screen.findByTestId("reward-criteria-dialog");
    expect(ticket).toHaveTextContent("আমানত পরিমাণ - যেহেতু টিকিটের দাবি ≥ ৳ 100");
    expect(within(ticket).getByRole("link", { name: "জমা" })).toHaveAttribute("href", "/deposit");
    expect(within(ticket).getByRole("progressbar", { name: "Task completion percentage" })).toHaveAttribute("aria-valuenow", "0");
    fireEvent.click(within(ticket).getByRole("button", { name: "Back to reward" }));
    expect(screen.getByRole("button", { name: "Golden egg 2" })).toBeDisabled();
    expect(calls.claim).not.toHaveBeenCalled();
  });
  it("does not start envelope rain when required valid referrals are missing", async () => {
    mount(false, "envelope", { ...base, reward_type: "envelope", deposit: 200, referrals: 9, missing: ["referrals"], requirements: [{ key: "deposit", done: true, target: 200, progress: 200, amount: 200, rule_key: "", title: "", url: "" }, { key: "valid_referrals", done: false, target: 10, progress: 9, amount: 200, rule_key: "", title: "", url: "" }] });
    const claim = await screen.findByRole("button", { name: "দাবি" });
    await waitFor(() => expect(claim).toBeEnabled());
    fireEvent.click(claim);
    const ticket = await screen.findByTestId("reward-criteria-dialog");
    expect(within(ticket).getByRole("link", { name: "আমন্ত্রণ" })).toHaveAttribute("href", "/invite-friends");
    expect(within(ticket).getByRole("progressbar", { name: "Task completion percentage" })).toHaveAttribute("aria-valuenow", "95");
    expect(screen.queryByRole("button", { name: "কার্ড খুলুন" })).not.toBeInTheDocument();
    expect(calls.claim).not.toHaveBeenCalled();
  });
  it("arms with Claim, then submits once when the member taps an egg", async () => {
    mount(false);
    const egg = await screen.findByRole("button", { name: "Golden egg 2" });
    expect(egg).toBeDisabled();
    const claim = screen.getByRole("button", { name: "দাবি" });
    await waitFor(() => expect(claim).toBeEnabled());
    fireEvent.click(claim);
    await waitFor(() => expect(egg).toBeEnabled());
    expect(calls.claim).not.toHaveBeenCalled();
    fireEvent.click(egg);
    fireEvent.click(egg);
    await waitFor(() => expect(calls.claim).toHaveBeenCalledTimes(1));
    expect(calls.claim).toHaveBeenCalledWith({ data: { rewardType: "egg", requestId: expect.any(String), taskSessionId: null } });
    await screen.findByRole("alert");
    expect(screen.queryByTestId("egg-hammer")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "দাবি" })).toBeEnabled();
  });
  it("opens the required task on Claim and never arms unverified eggs", async () => {
    mount(true);
    const claim = await screen.findByRole("button", { name: "দাবি" });
    await waitFor(() => expect(claim).toBeEnabled());
    fireEvent.click(claim);
    await waitFor(() => expect(calls.start).toHaveBeenCalledWith({ data: { rewardType: "egg" } }, expect.objectContaining({ client: expect.any(QueryClient) })));
    expect(calls.claim).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Back to reward" }));
    expect(screen.getByRole("button", { name: "Golden egg 3" })).toBeDisabled();
  });
  it("zooms into rain without a payout, and only claims when a card is picked", async () => {
    mount(false, "envelope");
    const claim = await screen.findByRole("button", { name: "দাবি" });
    await waitFor(() => expect(claim).toBeEnabled());
    fireEvent.click(claim);
    expect(calls.claim).not.toHaveBeenCalled();
    const cards = await screen.findAllByRole("button", { name: "কার্ড খুলুন" }, { timeout: 2000 });
    const card = cards[0];
    if (!card) throw new Error("No rain card");
    fireEvent.click(card);
    await waitFor(() => expect(calls.claim).toHaveBeenCalledTimes(1));
    await screen.findByRole("alert");
    expect(screen.queryByTestId("reward-result-dialog")).not.toBeInTheDocument();
    const retryCards = screen.getAllByRole("button", { name: "কার্ড খুলুন" });
    expect(retryCards[0]).toBeEnabled();
  });
  it("does not reveal an incomplete server claim", async () => {
    calls.claim.mockResolvedValue({
      id: "00000000-0000-4000-8000-000000000001", transaction_id: "RWD-QA", request_id: "00000000-0000-4000-8000-000000000002", task_session_id: null,
      user_id: "00000000-0000-4000-8000-000000000003", user_uid: "1000000", username: "Test", reward_type: "egg", before_balance: 0, reward_amount: 7.25, after_balance: 7.25, status: "pending", created_at: "2026-12-24T00:00:00Z", completed_at: null,
    });
    mount(false);
    const claim = await screen.findByRole("button", { name: "দাবি" });
    await waitFor(() => expect(claim).toBeEnabled());
    fireEvent.click(claim);
    fireEvent.click(screen.getByRole("button", { name: "Golden egg 2" }));
    await screen.findByRole("alert");
    expect(screen.queryByTestId("egg-hammer")).not.toBeInTheDocument();
    expect(screen.queryByTestId("reward-result-dialog")).not.toBeInTheDocument();
  });
  it("shows the flying hammer and the original prize frame only after a completed claim", async () => {
    calls.claim.mockResolvedValue({
      id: "00000000-0000-4000-8000-000000000001", transaction_id: "RWD-QA", request_id: "00000000-0000-4000-8000-000000000002", task_session_id: null,
      user_id: "00000000-0000-4000-8000-000000000003", user_uid: "1000000", username: "Test", reward_type: "egg", before_balance: 0, reward_amount: 7.25, after_balance: 7.25, status: "completed", created_at: "2026-12-24T00:00:00Z", completed_at: "2026-12-24T00:00:00Z",
    });
    mount(false);
    const claim = await screen.findByRole("button", { name: "দাবি" });
    await waitFor(() => expect(claim).toBeEnabled());
    fireEvent.click(claim);
    fireEvent.click(screen.getByRole("button", { name: "Golden egg 2" }));
    await screen.findByTestId("egg-hammer");
    expect(screen.queryByTestId("reward-result-dialog")).not.toBeInTheDocument();
    await screen.findByTestId("egg-open-1");
    await screen.findByTestId("reward-result-dialog", {}, { timeout: 4500 });
    expect(screen.getByTestId("reward-result-dialog")).toHaveTextContent("৳7.25");
    fireEvent.click(screen.getByRole("button", { name: "ঠিক আছে" }));
    await waitFor(() => expect(screen.queryByTestId("egg-open-1")).not.toBeInTheDocument());
    expect(calls.claim).toHaveBeenCalledTimes(1);
  });

});
