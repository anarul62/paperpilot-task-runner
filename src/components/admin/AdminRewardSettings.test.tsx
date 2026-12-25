import { EnglishLanguage } from "@/test/EnglishLanguage";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { rewardSettingsSchema } from "@/lib/rewards";
const calls = vi.hoisted(() => ({ save: vi.fn(), methods: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/admin-data", () => ({ adminPass: () => "test-only-credential" }));
vi.mock("@/lib/reward-admin.functions", () => ({ saveRewardSettings: calls.save }));
vi.mock("@/lib/payment-types.functions", () => ({ getPaymentTypesPublic: calls.methods }));
import { AdminRewardSettings } from "./AdminRewardSettings";
const setting = rewardSettingsSchema.parse({ reward_type: "egg", enabled: true, min_reward: 1, max_reward: 10, individual_reward: 5, winning_probability: 100, daily_claim_limit: 1, eligibility: "all", cooldown_seconds: 0, expires_at: null, animation_enabled: true, task_required: false, task_title: "", task_description: "", task_instructions: "", task_url: "", task_type: "link", verification_method: "manual_review", task_enabled: true, task_expiry_minutes: 60, daily_task_limit: 1, egg_count: 8 });
function mount() {
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}><AdminRewardSettings settings={[setting]} /></QueryClientProvider>, { wrapper: EnglishLanguage });
}
afterEach(cleanup);
beforeEach(() => { vi.clearAllMocks(); calls.methods.mockResolvedValue([]); calls.save.mockResolvedValue(setting); });
describe("reward global rules save", () => {
  it("saves checked global rules and the exact configured streak target with one-time recurrence", async () => {
    mount();
    fireEvent.click(screen.getByRole("checkbox", { name: "App download (one time)" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Daily Login Streak" }));
    fireEvent.change(screen.getByLabelText("Consecutive login days"), { target: { value: "5" } });
    fireEvent.change(screen.getByLabelText("Reward Repeat"), { target: { value: "once" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Golden Egg" }));
    await waitFor(() => expect(calls.save).toHaveBeenCalledTimes(1));
    expect(calls.save).toHaveBeenCalledWith({ data: { password: "test-only-credential", settings: expect.objectContaining({ require_app_download: true, claim_repeat_mode: "once", personal_task_override: false, advanced_rules: [expect.objectContaining({ type: "login_streak", target: 5 })] }) } }, expect.anything());
  });
  it("can retry a rejected save without losing the selected rules", async () => {
    calls.save.mockRejectedValueOnce(new Error("Temporary save failure"));
    mount();
    fireEvent.click(screen.getByRole("checkbox", { name: "Daily bet complete" }));
    fireEvent.change(screen.getByLabelText("Required bet amount (৳)"), { target: { value: "250" } });
    const button = screen.getByRole("button", { name: "Save Golden Egg" });
    fireEvent.click(button);
    await waitFor(() => expect(calls.save).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    await waitFor(() => expect(calls.save).toHaveBeenCalledTimes(2));
    expect(calls.save).toHaveBeenLastCalledWith({ data: { password: "test-only-credential", settings: expect.objectContaining({ minimum_bet: 250 }) } }, expect.anything());
  });
});
