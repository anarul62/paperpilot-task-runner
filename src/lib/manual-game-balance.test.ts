import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createManualBalanceLaunch, verifyManualBalanceToken } from "./manual-game-balance.server";
import { applyGameCallback } from "./game-launch.server";

const state = vi.hoisted(() => ({
  filters: [] as [string, string][], reads: 0, error: false, demo: false, keyHash: "",
  rpcCalls: Array<{ name: string; args: Record<string, unknown> }>(),
}));
vi.mock("./aviator-round.server", () => ({
  checkAviatorRound: vi.fn<() => Promise<{ rounds: string[]; maxMultiplier: number } | "unsupported" | null>>(async () => ({ rounds: ["round-1"], maxMultiplier: 1.05 })),
}));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  from: (table: string) => {
    state.reads += 1;
    const query = { select: () => query, eq: (name: string, value: string) => { state.filters.push([name, value]); return query; },
      maybeSingle: async () => table === "manual_game_callback_settings"
        ? { data: state.keyHash ? { key_hash: state.keyHash } : null, error: null }
        : { data: { uid: "1000001", balance: 42.75, demo: state.demo }, error: state.error ? new Error("read failed") : null } };
    return query;
  },
  rpc: async (name: string, args: Record<string, unknown>) => {
    state.rpcCalls.push({ name, args });
    return { data: { result: "settled", balance: 32.75 }, error: null };
  },
} }));
import { checkAviatorRound } from "./aviator-round.server";
import { handleApiGameCallback, handleGameCallback, handleManualGameCallback, readCallbackPayload } from "./game-callback.server";
const account = { uid: "1000001", balance: 42.75 };
async function launch() { return new URL(await createManualBalanceLaunch("https://game.example/?lang=en", account, "https://site.example", "800", "owner-id")); }
async function token() { return (await launch()).searchParams.get("token") ?? ""; }
beforeEach(() => {
  vi.stubEnv("GAME_TOKEN_SECRET", "test-signing-key-not-a-real-key");
  state.filters = []; state.reads = 0; state.error = false; state.demo = false; state.keyHash = ""; state.rpcCalls = [];
  vi.mocked(checkAviatorRound).mockClear();
});
afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });
describe("PHP-compatible read-only game balance handshake", () => {
  it("keeps the compatibility entry on the manual handler", () => {
    expect(handleGameCallback).toBe(handleManualGameCallback);
  });
  it("does not grant API access using a valid manual game token", async () => {
    const response = await handleApiGameCallback({ token: await token(), member_account: account.uid });
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ ok: false, code: 1, msg: "API game callback requires verified provider authentication" });
    expect(state.reads).toBe(0);
  });
  it("rejects malformed API events without invoking manual balance reads", async () => {
    expect((await handleApiGameCallback(null)).status).toBe(400);
    expect(state.reads).toBe(0);
  });
  it("does not settle an unverified API win or disclose a balance", async () => {
    const response = await handleApiGameCallback({ token: await token(), member_account: account.uid, win_amount: 100, serial_number: "api-event" });
    expect(response.status).toBe(503);
    expect(await response.json()).not.toHaveProperty("balance");
    expect(state.reads).toBe(0);
  });
  it("sends server balance, numeric member, return URL and callback token without a member login token", async () => {
    const url = await launch();
    expect(url.searchParams.get("balance")).toBe("42.75");
    expect(url.searchParams.get("member_account")).toBe("1000001");
    expect(url.searchParams.get("lang")).toBe("en");
    expect(url.searchParams.get("return_url")).toBe("https://site.example");
    const callback = new URL(url.searchParams.get("callback_url") ?? "");
    expect(callback.pathname).toBe("/api/public/game/Callback.php");
    expect(callback.searchParams.get("token")).toBe(url.searchParams.get("token"));
    expect(await verifyManualBalanceToken(url.searchParams.get("token") ?? "")).toEqual({ id: "1000001", userId: "owner-id", gameOrigin: "https://game.example" });
  });
  it("reads the current balance through callback URL token plus PHP JSON body", async () => {
    const url = await launch();
    const request = new Request(url.searchParams.get("callback_url") ?? "", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ member_account: "1000001", bet_amount: 0, win_amount: 0 }) });
    const response = await handleGameCallback(await readCallbackPayload(request));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ code: 0, msg: "Success", balance: 42.75, credit_amount: 42.75 });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(state.filters).toEqual([["user_id", "owner-id"], ["uid", "1000001"]]);
  });
  const send = async (body: Record<string, unknown>) => {
    const callback = (await launch()).searchParams.get("callback_url") ?? "";
    return handleGameCallback(await readCallbackPayload(new Request(callback, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ member_account: 1000001, ...body }),
    })));
  };
  it("settles a real member's keyless bet and win from the launch token", async () => {
    const bet = await send({ game_uid: "aviator", bet_amount: 10, win_amount: 0, serial_number: "bet-1", game_round: "round-1" });
    expect(await bet.json()).toMatchObject({ code: 0, balance: 32.75 });
    expect(checkAviatorRound).not.toHaveBeenCalled();
    const win = await send({ bet_amount: 0, win_amount: 10.5, serial_number: "win-1", game_round: "round-1" });
    expect(await win.json()).toMatchObject({ code: 0 });
    expect(state.rpcCalls.map((call) => call.name)).toEqual(["settle_verified_round_event", "settle_verified_round_event"]);
    expect(state.rpcCalls[1]?.args).toMatchObject({ p_uid: "1000001", p_game_code: "800", p_rounds: ["round-1"], p_win: 10.5, p_max_multiplier: 1.05 });
  });
  it("refuses a win when the game's round cannot be confirmed", async () => {
    vi.mocked(checkAviatorRound).mockResolvedValueOnce(null);
    const response = await send({ bet_amount: 0, win_amount: 10, serial_number: "win-2", game_round: "fake" });
    expect(await response.json()).toMatchObject({ code: 1, balance: 42.75 });
    expect(state.rpcCalls).toHaveLength(0);
  });
  it("limits games without public rounds to 100 times the bet", async () => {
    vi.mocked(checkAviatorRound).mockResolvedValue("unsupported");
    expect(await (await send({ bet_amount: 1, win_amount: 101, serial_number: "combo-1" })).json()).toMatchObject({ code: 1 });
    expect(state.rpcCalls).toHaveLength(0);
    expect(await (await send({ bet_amount: 1, win_amount: 100, serial_number: "combo-2" })).json()).toMatchObject({ code: 0 });
    expect(state.rpcCalls[0]).toMatchObject({ name: "settle_manual_game_event", args: { p_bet: 1, p_win: 100, p_demo_only: false } });
    await send({ win_amount: 50, serial_number: "win-3" });
    expect(state.rpcCalls[1]?.args).toMatchObject({ p_max_multiplier: 100 });
  });
  it("uses the demo or configured keyed path without trusting an absolute balance", async () => {
    state.demo = true;
    const demo = await handleGameCallback({ token: await token(), member_account: 1000001, serial_number: "demo-1", bet_amount: 1, win_amount: 0 });
    expect(demo.status).toBe(200);
    expect(state.rpcCalls[0]?.args).toMatchObject({ p_demo_only: true });
    state.demo = false;
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("configured-key"));
    state.keyHash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
    const keyed = await handleGameCallback({ token: await token(), member_account: 1000001, serial_number: "keyed-1", key: "configured-key", bet_amount: 1, win_amount: 0 });
    expect(keyed.status).toBe(200);
    expect(state.rpcCalls[1]?.name).toBe("settle_manual_game_event");
    expect(state.rpcCalls[1]?.args).toMatchObject({ p_demo_only: false });
  });
  it.each(["", "not.a.jwt", "%%%.$.$"])("rejects unsigned or malformed requests before reading private data: %s", async (value) => {
    expect((await handleGameCallback({ token: value, member_account: account.uid })).status).toBe(401);
    expect(state.reads).toBe(0);
  });
  it("rejects another member even with a valid player token", async () => {
    expect((await handleGameCallback({ token: await token(), member_account: "1000002" })).status).toBe(403);
    expect(state.reads).toBe(0);
  });
  it("keeps the balance capability for six hours, then expires it", async () => {
    vi.useFakeTimers(); const value = await token(); vi.advanceTimersByTime(6 * 3600000 - 1000);
    expect(await verifyManualBalanceToken(value)).not.toBeNull();
    vi.advanceTimersByTime(1000);
    expect(await verifyManualBalanceToken(value)).toBeNull();
  });
  it("rejects a modified signature", async () => {
    const value = await token(); const parts = value.split(".");
    expect(await verifyManualBalanceToken(`${parts[0]}.${parts[1]}.invalid`)).toBeNull();
  });
  it.each([{ balance: 1000 }, { amount: 50 }])("never accepts an absolute wallet value: %j", async (changes) => {
    const response = await handleGameCallback({ token: await token(), ...changes });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: 1, balance: 42.75, credit_amount: 42.75 });
    expect(state.filters).toEqual([["user_id", "owner-id"], ["uid", "1000001"]]);
  });
  it("requires a serial number for a money event", async () => {
    expect((await send({ bet_amount: 1 })).status).toBe(400);
    expect(state.rpcCalls).toHaveLength(0);
  });
  it("rejects a negative or conflicting money event", async () => {
    const negative = await handleGameCallback({ token: await token(), serial_number: "negative", bet: -5 });
    expect(negative.status).toBe(400);
    const conflicting = await handleGameCallback({ token: await token(), serial_number: "conflict", bet_amount: 1, bet: 2 });
    expect(conflicting.status).toBe(400);
  });
  it("rejects conflicting nonzero aliases even if the primary bet field is zero", async () => {
    const response = await handleGameCallback({ token: await token(), serial_number: "alias", bet_amount: 0, bet: 10, win_amount: 0 });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: 1, balance: 42.75 });
  });
  it.each(["text/plain", "application/json", ""])("reads PHP JSON without losing the body: %s", async (type) => {
    const url = await launch();
    const request = new Request(url.searchParams.get("callback_url") ?? "", { method: "POST", headers: type ? { "Content-Type": type } : {}, body: JSON.stringify({ member_account: 1000001, bet_amount: 0, win_amount: 0 }) });
    const response = await handleGameCallback(await readCallbackPayload(request));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ code: 0, balance: 42.75 });
  });
  it("accepts the scoped balance token in the Authorization header with form fields", async () => {
    const request = new Request("https://site.example/Callback.php", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Authorization: `Bearer ${await token()}` }, body: "member_account=1000001&bet_amount=0&win_amount=0" });
    expect((await handleGameCallback(await readCallbackPayload(request))).status).toBe(200);
  });
  it("reads multipart PHP fields and GET balance queries", async () => {
    const form = new FormData();
    form.set("member_account", "1000001"); form.set("bet_amount", "0"); form.set("win_amount", "0");
    const callback = (await launch()).searchParams.get("callback_url") ?? "";
    for (const request of [new Request(callback, { method: "POST", body: form }), new Request(callback)]) {
      const response = await handleGameCallback(await readCallbackPayload(request));
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ code: 0, balance: 42.75 });
    }
  });
  it.each(["{broken", "null", "[]"])("rejects invalid PHP bodies instead of silently returning success: %s", async (body) => {
    const request = new Request((await launch()).searchParams.get("callback_url") ?? "", { method: "POST", headers: { "Content-Type": "application/json" }, body });
    expect((await handleGameCallback(await readCallbackPayload(request))).status).toBe(400);
    expect(state.reads).toBe(0);
  });
  it("rejects the legacy absolute-wallet writer", async () => {
    await expect(applyGameCallback({ token: await token(), memberAccount: account.uid, balance: 999 })).resolves.toEqual({ ok: false, error: "provider_verification_required" });
    expect(state.reads).toBe(0);
  });
  it("reports failed balance reads instead of false success", async () => {
    state.error = true;
    expect((await handleGameCallback({ token: await token() })).status).toBe(500);
  });
  it("uses a purpose-separated server session key when a dedicated key is not set", async () => {
    vi.stubEnv("GAME_TOKEN_SECRET", ""); vi.stubEnv("ADMIN_SESSION_SECRET", "test-panel-key");
    const value = await token(); expect(await verifyManualBalanceToken(value)).not.toBeNull();
    vi.stubEnv("ADMIN_SESSION_SECRET", ""); expect(await verifyManualBalanceToken(value)).toBeNull();
    await expect(launch()).rejects.toThrow("প্রস্তুত নেই");
  });
});
