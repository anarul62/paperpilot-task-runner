import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ permission: vi.fn(), read: vi.fn(), lt: vi.fn(), eq: vi.fn(), limit: vi.fn(), from: vi.fn() }));
vi.mock("./reward-admin.server", () => ({ assertRewardPermission: mocks.permission }));
vi.mock("@/integrations/supabase/client.server", () => {
  return { supabaseAdmin: { from: (name: string) => {
    mocks.from(name);
    const query = Object.assign(Promise.resolve().then(() => mocks.read()), {
      select: () => query, order: () => query,
      lt: (key: string, value: number) => { mocks.lt(key, value); return query; },
      eq: (key: string, value: string) => { mocks.eq(key, value); return query; },
      limit: (size: number) => { mocks.limit(size); return query; },
    });
    return query;
  } } };
});
import { readRewardAudit } from "./reward-audit.server";

const row = (id: number) => ({ id, actor: "panel-actor", action: "reward_claimed", reward_type: "egg", details: { reward_amount: 5, secret_key: "private" }, created_at: "2026-12-24T10:00:00Z" });
beforeEach(() => { vi.clearAllMocks(); mocks.permission.mockResolvedValue(undefined); });

describe("protected reward audit reader", () => {
  it("refuses a panel administrator without reward permission before accessing records", async () => {
    mocks.permission.mockRejectedValue(new Error("Unauthorized"));
    await expect(readRewardAudit("restricted-admin", { before: null, action: "", type: "" })).rejects.toThrow("Unauthorized");
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("continues below a low API cap and returns a non-overlapping older-page cursor", async () => {
    mocks.read.mockResolvedValueOnce({ data: Array.from({ length: 10 }, (_, index) => row(30 - index)), error: null })
      .mockResolvedValueOnce({ data: Array.from({ length: 11 }, (_, index) => row(20 - index)), error: null });
    const result = await readRewardAudit("owner", { before: null, action: "reward_claimed", type: "egg" });
    expect(result.rows).toHaveLength(20);
    expect(result.next).toBe(11);
    expect(result.rows.at(-1)?.id).toBe(11);
    expect(mocks.lt).toHaveBeenCalledWith("id", 21);
    expect(mocks.eq).toHaveBeenCalledWith("action", "reward_claimed");
    expect(mocks.eq).toHaveBeenCalledWith("reward_type", "egg");
    expect(result.rows[0]?.details).toEqual({ reward_amount: 5 });
  });
  it("only returns older rows and reports the end of history", async () => {
    mocks.read.mockResolvedValueOnce({ data: [row(9)], error: null }).mockResolvedValueOnce({ data: [], error: null });
    const result = await readRewardAudit("owner", { before: 11, action: "", type: "" });
    expect(mocks.lt).toHaveBeenCalledWith("id", 11);
    expect(result.next).toBeNull();
    expect(result.rows.map((value) => value.id)).toEqual([9]);
  });
  it("reports a failed read rather than showing an empty successful history", async () => {
    mocks.read.mockResolvedValue({ data: null, error: { message: "connection unavailable" } });
    await expect(readRewardAudit("owner", { before: null, action: "", type: "" })).rejects.toThrow("ইতিহাস লোড করা যায়নি");
  });
});