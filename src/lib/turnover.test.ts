import { describe, expect, it } from "vitest";
import { requirementsPercent, rewardCriteriaSchema, turnoverControlSchema, turnoverProgress } from "./turnover";
import { rewardSettingsSchema } from "./rewards";

describe("turnover administration", () => {
  it("supports deposit multipliers and category contributions", () => {
    const control = turnoverControlSchema.parse({ settings: { enabled: true, deposit_multiplier: 5, withdrawal_lock: true }, contributions: [{ category: "slots", percentage: 100 }, { category: "live", percentage: 20 }] });
    expect(control.settings.deposit_multiplier).toBe(5);
    expect(control.contributions[1]?.percentage).toBe(20);
  });
  it("rejects negative multipliers", () => {
    expect(turnoverControlSchema.safeParse({ settings: { enabled: true, deposit_multiplier: -1, withdrawal_lock: true }, contributions: [{ category: "slots", percentage: 100 }] }).success).toBe(false);
  });
  it("rejects contributions over one hundred percent", () => {
    expect(turnoverControlSchema.safeParse({ settings: { enabled: true, deposit_multiplier: 1, withdrawal_lock: true }, contributions: [{ category: "slots", percentage: 101 }] }).success).toBe(false);
  });
  it("rejects duplicate category rules rather than silently replacing one", () => {
    expect(turnoverControlSchema.safeParse({ settings: { enabled: true, deposit_multiplier: 1, withdrawal_lock: true }, contributions: [{ category: "slots", percentage: 100 }, { category: "slots", percentage: 0 }] }).success).toBe(false);
  });
  it("shows remaining completion without exceeding one hundred percent", () => {
    expect(turnoverProgress(1000, 200)).toBe(20);
    expect(turnoverProgress(1000, 1200)).toBe(100);
    expect(turnoverProgress(0, 0)).toBe(100);
  });
  it("retains separate per-reward deposit and referral thresholds", () => {
    expect(rewardSettingsSchema.shape.minimum_deposit.parse(200)).toBe(200);
    expect(rewardSettingsSchema.shape.minimum_referrals.parse(10)).toBe(10);
    expect(rewardSettingsSchema.shape.minimum_referrals.safeParse(2.5).success).toBe(false);
    expect(rewardSettingsSchema.shape.minimum_deposit.safeParse(-1).success).toBe(false);
  });
  it("shows the ticket percentage as the average of all rules, or the best rule when any one is enough", () => {
    const rows = [{ done: true, target: 200, progress: 200 }, { done: false, target: 10, progress: 5 }];
    expect(requirementsPercent(rows, "all")).toBe(75);
    expect(requirementsPercent(rows, "any")).toBe(100);
    expect(requirementsPercent([], "all")).toBe(100);
  });
  it("reads rule progress for deposit, app download and daily bet from the server status", () => {
    const status = rewardCriteriaSchema.parse({ reward_type: "egg", eligible: false, deposit: 50, referrals: 0, turnover: 0, bet: 20, app_download: false, missing: ["deposit", "app_download", "bet"], mode: "all", period: "daily", personal_task: false,
      requirements: [{ key: "deposit", done: false, target: 100, progress: 50, amount: 100 }, { key: "app_download", done: false, target: 1, progress: 0, amount: 0 }, { key: "bet", done: false, target: 200, progress: 20, amount: 200 }] });
    expect(status.requirements.map((row) => row.key)).toEqual(["deposit", "app_download", "bet"]);
    expect(status.period).toBe("daily");
  });
});