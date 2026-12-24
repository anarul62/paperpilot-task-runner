import { describe, expect, it } from "vitest";
import { rewardAuditFilterSchema, safeAuditDetails } from "./reward-audit";

describe("reward audit data protection", () => {
  it("keeps known operational values without exposing credentials or entire settings", () => {
    expect(safeAuditDetails({ member_uid: "1000001", enabled: false, reward_amount: 5, password: "private", secret_key: "private", settings: { key: "private" } })).toEqual({ member_uid: "1000001", enabled: false, reward_amount: 5 });
  });
  it("rejects nested objects even under a permitted key", () => {
    expect(safeAuditDetails({ status: { secret: "private" }, task_id: "task-1" })).toEqual({ task_id: "task-1" });
  });
  it("handles missing or malformed details safely", () => {
    expect(safeAuditDetails(null)).toEqual({});
    expect(safeAuditDetails(["private"])).toEqual({});
  });
  it("only accepts positive audit cursors and known reward types", () => {
    expect(rewardAuditFilterSchema.safeParse({ before: -1 }).success).toBe(false);
    expect(rewardAuditFilterSchema.safeParse({ type: "unknown" }).success).toBe(false);
    expect(rewardAuditFilterSchema.parse({ before: 40, action: " reward_claimed " })).toEqual({ before: 40, action: "reward_claimed", type: "" });
  });
});