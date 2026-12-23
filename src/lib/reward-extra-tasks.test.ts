import { describe, expect, it } from "vitest";
import { extraRewardTaskInputSchema, extraTaskProgressPercent } from "./reward-extra-tasks";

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
