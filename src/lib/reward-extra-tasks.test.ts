import { describe, expect, it } from "vitest";
import { extraRewardTaskInputSchema, extraRewardTaskSchema, extraTaskProgressPercent, extraTaskTerms } from "./reward-extra-tasks";
import { rewardTaskSchema } from "./rewards";

const task = {
  uid: "10025",
  reward_type: "egg",
  task_type: "deposit",
  target_value: 100,
  reward_amount: 50,
  referral_requirement: "signup",
  referral_min_deposit: 0,
  title: "Deposit task",
  instructions: "Complete a verified deposit",
  enabled: true,
  expires_at: null,
};

describe("UID extra reward tasks", () => {
  it("keeps a started session's target and reward after an admin edit", () => {
    const id = "7e17c2d0-8a6f-4ae8-b33c-c8d5416eb501";
    const assignment = extraRewardTaskSchema.parse({ ...task, id, user_id: id, target_value: 500,
      reward_amount: 50, created_at: "2026-12-23T00:00:00Z", updated_at: "2026-12-23T00:00:00Z" });
    const session = rewardTaskSchema.parse({ id, user_id: id, reward_type: "egg", status: "started",
      verification_method: "automatic", created_at: "2026-12-23T00:00:00Z", expires_at: "2026-12-24T00:00:00Z",
      submitted_at: null, verified_at: null, verified_by: "", custom_task_id: id, task_type: "deposit", target_value: 100, fixed_reward: 10 });
    const terms = extraTaskTerms(assignment, session);
    expect(terms.target_value).toBe(100);
    expect(terms.reward_amount).toBe(10);
  });
  it("keeps the administrator's deposit target and fixed member reward", () => {
    const parsed = extraRewardTaskInputSchema.parse(task);
    expect(parsed.target_value).toBe(100);
    expect(parsed.reward_amount).toBe(50);
  });
  it("requires a deposit amount when only depositing referrals qualify", () => {
    expect(extraRewardTaskInputSchema.safeParse({
      ...task,
      task_type: "referral",
      referral_requirement: "deposit",
      referral_min_deposit: 0,
    }).success).toBe(false);
  });
  it("does not require a deposit for signup-only referral tasks", () => {
    expect(extraRewardTaskInputSchema.safeParse({ ...task, task_type: "referral" }).success).toBe(true);
  });
  it("never shows progress above the administrator's target", () => {
    expect(extraTaskProgressPercent(150, 100)).toBe(100);
    expect(extraTaskProgressPercent(25, 100)).toBe(25);
  });
});
