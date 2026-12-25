// @vitest-environment node
import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  settings: { gateway_enabled: true, astro_merchant_key: "MK", astro_secret_key: "KEY" },
  order: null as null | { order_sn: string; amount: number; status: string; credited: boolean },
  updates: [] as Record<string, unknown>[],
  settle: vi.fn<(orderSn: string, paidMoney?: number, note?: string) => Promise<string>>(async () => "credited"),
}));

vi.mock("@/lib/lgpay.server", () => ({ loadSettings: async () => state.settings, settleDepositOrder: state.settle }));
vi.mock("@/integrations/supabase/client.server", () => {
  const done = { data: null, error: null };
  const update = (row: Record<string, unknown>) => {
    state.updates.push(row);
    const result: Promise<typeof done> & { eq: () => typeof result } = Object.assign(Promise.resolve(done), { eq: () => result });
    return result;
  };
  const from = () => {
    const chain = { select: () => chain, ilike: () => chain, or: () => chain, limit: async () => ({ data: state.order ? [state.order] : [], error: null }), update };
    return chain;
  };
  return { supabaseAdmin: { from } };
});

import { handleAstroWebhook } from "./astropay-webhook.server";

const sign = (p: Record<string, string>, secret = "KEY") =>
  createHash("md5").update(`amount=${p["amount"]}&commission=${p["commission"]}&orderId=${p["orderId"]}&status=${p["status"]}&utr=${p["utr"]}&secret=${secret}`).digest("hex").toUpperCase();
const post = (payload: Record<string, string>) =>
  handleAstroWebhook(new Request("https://site.example/api/public/astropay/notify", { method: "POST", body: JSON.stringify(payload) }));
const paid = { orderId: "A1", amount: "500.0000", commission: "35.0000", status: "10", utr: "437558231943" };

describe("AstroPay deposit callback", () => {
  beforeEach(() => {
    state.settings = { gateway_enabled: true, astro_merchant_key: "MK", astro_secret_key: "KEY" };
    state.order = { order_sn: "A1", amount: 500, status: "pending", credited: false };
    state.updates = [];
    state.settle.mockClear();
  });
  it("credits the wallet once for a correctly signed success", async () => {
    const res = await post({ ...paid, sign: sign(paid) });
    expect(res.status).toBe(200);
    expect(state.settle).toHaveBeenCalledExactlyOnceWith("A1", 500, "utr 437558231943");
  });
  it("rejects a forged or unsigned callback without touching the order", async () => {
    expect((await post({ ...paid, sign: sign(paid, "WRONG") })).status).toBe(401);
    expect((await post(paid)).status).toBe(401);
    expect(state.settle).not.toHaveBeenCalled();
    expect(state.updates).toEqual([]);
  });
  it("stays closed until the gateway keys are saved and switched on", async () => {
    state.settings = { gateway_enabled: false, astro_merchant_key: "MK", astro_secret_key: "KEY" };
    expect((await post({ ...paid, sign: sign(paid) })).status).toBe(503);
    expect(state.settle).not.toHaveBeenCalled();
  });
  it("answers 2xx without a second credit when the order is already credited", async () => {
    state.order = { order_sn: "A1", amount: 500, status: "paid", credited: true };
    expect((await post({ ...paid, sign: sign(paid) })).status).toBe(200);
    expect(state.settle).not.toHaveBeenCalled();
  });
  it("leaves the order for admin review when the paid amount differs", async () => {
    const short = { ...paid, amount: "100.0000" };
    expect((await post({ ...short, sign: sign(short) })).status).toBe(200);
    expect(state.settle).not.toHaveBeenCalled();
    expect(state.updates).toEqual([{ callback_msg: "amount mismatch: paid 100.0000, ordered 500" }]);
  });
  it("marks a pending order failed on status 9 and never credits", async () => {
    const failed = { ...paid, status: "9" };
    expect((await post({ ...failed, sign: sign(failed) })).status).toBe(200);
    expect(state.updates).toEqual([{ status: "failed", callback_msg: "payment failed" }]);
    expect(state.settle).not.toHaveBeenCalled();
  });
  it("acknowledges an unknown order without changes", async () => {
    state.order = null;
    expect((await post({ ...paid, sign: sign(paid) })).status).toBe(200);
    expect(state.settle).not.toHaveBeenCalled();
  });
});
