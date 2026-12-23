import { describe, expect, it } from "vitest";
import { parseRewardClaimResponse, rewardClaimSchema, rewardError, rewardSettingsSchema } from "./rewards";

const settings = {
  reward_type: "egg",
  enabled: true,
  min_reward: 1,
  max_reward: 50,
  individual_reward: 0,
  winning_probability: 100,
  daily_claim_limit: 1,
  eligibility: "all",
  cooldown_seconds: 30,
  expires_at: null,
  animation_enabled: true,
  task_required: true,
  task_title: "Verify task",
  task_description: "",
  task_instructions: "",
  task_url: "",
  task_type: "link",
  verification_method: "manual_review",
  task_enabled: true,
  task_expiry_minutes: 60,
  daily_task_limit: 3,
  egg_count: 8,
};

describe("reward controls", () => {
  it("accepts a valid Golden Egg configuration", () => {
    expect(rewardSettingsSchema.parse(settings).daily_claim_limit).toBe(1);
  });
  it("rejects a maximum below the minimum", () => {
    expect(rewardSettingsSchema.safeParse({ ...settings, min_reward: 51 }).success).toBe(false);
  });
  it("rejects unsafe task links", () => {
    expect(rewardSettingsSchema.safeParse({ ...settings, task_url: "javascript:alert(1)" }).success).toBe(false);
    expect(rewardSettingsSchema.safeParse({ ...settings, task_url: "http://example.com" }).success).toBe(false);
  });
  it("never treats an error-shaped response as a successful claim", () => {
    expect(() => parseRewardClaimResponse({ error: { message: "Cooldown is active" } })).toThrow("Cooldown is active");
  });
  it("always provides a visible failure message", () => {
    expect(rewardError({ error: { message: "Cooldown is active" } })).toBe("Cooldown শেষ হলে আবার চেষ্টা করুন।");
    expect(rewardError("")).toBe("Reward কাজটি সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।");
  });
  it("keeps the documented before, reward and after balance values", () => {
    const claim = rewardClaimSchema.parse({
      id: "7e17c2d0-8a6f-4ae8-b33c-c8d5416eb501",
      transaction_id: "RWD-00000001",
      request_id: "7e17c2d0-8a6f-4ae8-b33c-c8d5416eb502",
      task_session_id: null,
      user_id: "7e17c2d0-8a6f-4ae8-b33c-c8d5416eb503",
      user_uid: "10025",
      username: "Member",
      reward_type: "egg",
      before_balance: 500,
      reward_amount: 50,
      after_balance: 550,
      status: "completed",
      created_at: "2026-12-23T00:00:00Z",
      completed_at: "2026-12-23T00:00:00Z",
    });
    expect(claim.after_balance - claim.before_balance).toBe(claim.reward_amount);
  });
});
