// @vitest-environment node
import { createHmac } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { createManualBalanceLaunch } from "./manual-game-balance.server";
import { handleManualGameRequest } from "./game-callback.server";

const secret = "test-only-game-callback-secret-0123456789";
const member = "00000000-0000-4000-8000-000000000001";
const database = new PGlite();
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  rpc: async (_name: string, a: Record<string, unknown>) => {
    const { rows } = await database.query<{ r: unknown }>("SELECT settle_game_round($1,$2,$3,$4,$5,$6,$7) AS r",
      [a["p_user_id"], a["p_uid"], a["p_game_code"], a["p_serial"], a["p_bet"], a["p_win"], a["p_round"]]);
    return { data: rows[0]?.r, error: null };
  },
} }));

const balance = async () => Number((await database.query<{ balance: string }>("SELECT balance FROM app_accounts WHERE user_id=$1", [member])).rows[0]?.balance);
async function launchToken() {
  const url = await createManualBalanceLaunch("https://game.example/", { uid: "1000001", balance: 100 }, "https://goclub1.com", "802", member);
  return new URL(url).searchParams.get("token") ?? "";
}
function send(body: unknown, options: { key?: string; time?: number; tamper?: string } = {}) {
  const raw = JSON.stringify(body);
  const time = String(options.time ?? Math.floor(Date.now() / 1000));
  const signature = createHmac("sha256", options.key ?? secret).update(`${time}.${raw}`).digest("hex");
  return handleManualGameRequest(new Request("https://goclub1.com/Callback.php", { method: "POST", body: options.tamper ?? raw,
    headers: { "Content-Type": "application/json", "X-Game-Timestamp": time, "X-Game-Signature": signature } }));
}

beforeAll(async () => {
  await database.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE app_accounts(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid UNIQUE, uid text, phone text, balance numeric, demo boolean DEFAULT false, updated_at timestamptz);
    CREATE TABLE game_bet_logs(id uuid PRIMARY KEY, user_id uuid, phone text, game_code text, bet_amount numeric, win_amount numeric, profit_loss numeric, balance_before numeric, balance_after numeric, serial_number text, game_round text, currency_code text);
    CREATE TABLE site_games(game_id text, category text);
    CREATE TABLE turnover_contributions(category text PRIMARY KEY);
    CREATE TABLE verified_turnover_events(user_id uuid, provider text, event_id text, category text, stake numeric, currency_code text, occurred_at timestamptz, UNIQUE(provider,event_id));
    INSERT INTO turnover_contributions VALUES ('crash'),('other'); INSERT INTO site_games VALUES ('802','Crash');`);
  const file = readdirSync("drizzle/migrations").find((name) => name.endsWith("settle_signed_game_rounds.sql"));
  await database.exec(readFileSync(`drizzle/migrations/${file}`, "utf8"));
}, 30_000);
afterAll(() => database.close());
beforeEach(async () => {
  vi.stubEnv("GAME_CALLBACK_SECRET", secret); vi.stubEnv("GAME_TOKEN_SECRET", "test-launch-key");
  await database.exec(`DELETE FROM app_accounts; DELETE FROM game_bet_logs; DELETE FROM verified_turnover_events;
    INSERT INTO app_accounts(user_id,uid,phone,balance) VALUES ('${member}','1000001','017',100)`);
});
afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });

it("updates the wallet, history and turnover once when the same signed round repeats", async () => {
  const body = { token: await launchToken(), serial_number: "r1", bet_amount: "10.00", win_amount: "25.50" };
  expect(await (await send(body)).json()).toMatchObject({ code: 0, balance: 115.5, credit_amount: 115.5 });
  expect(await (await send(body)).json()).toMatchObject({ code: 0, balance: 115.5 });
  expect(await balance()).toBe(115.5);
  expect((await database.query("SELECT game_code, win_amount FROM game_bet_logs")).rows).toEqual([{ game_code: "802", win_amount: "25.5" }]);
  expect((await database.query("SELECT category, stake FROM verified_turnover_events")).rows).toEqual([{ category: "crash", stake: "10" }]);
  expect((await send({ ...body, win_amount: "900.00" })).status).toBe(409);
  expect(await balance()).toBe(115.5);
});

it("rejects a bet larger than the balance", async () => {
  expect(await (await send({ token: await launchToken(), serial_number: "r2", bet_amount: 500 })).json()).toMatchObject({ code: 1, msg: "Insufficient balance", balance: 100 });
  expect(await balance()).toBe(100);
});

it("refuses forged, altered, stale and unconfigured requests", async () => {
  const body = { token: await launchToken(), serial_number: "r3", win_amount: 50 };
  expect((await send(body, { key: "a-player-guessing-the-signing-secret-000" })).status).toBe(401);
  expect((await send(body, { tamper: JSON.stringify({ ...body, win_amount: 5000 }) })).status).toBe(401);
  expect((await send(body, { time: Math.floor(Date.now() / 1000) - 301 })).status).toBe(401);
  vi.stubEnv("GAME_CALLBACK_SECRET", "");
  expect((await send(body)).status).toBe(503);
  expect(await balance()).toBe(100);
});

it("refuses another member, a bad launch token, negative money and absolute balances", async () => {
  const token = await launchToken();
  expect((await send({ token, member_account: "1000002", serial_number: "a", win_amount: 5 })).status).toBe(403);
  expect((await send({ token: "x.y.z", serial_number: "b", win_amount: 5 })).status).toBe(401);
  expect((await send({ token, serial_number: "c", bet_amount: -5 })).status).toBe(400);
  expect((await send({ token, serial_number: "d", win_amount: 5, balance: 9999 })).status).toBe(400);
  expect(await balance()).toBe(100);
});

it("lets a round finish after the launch token expires, but not a day later", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const token = await launchToken();
  vi.setSystemTime(Date.now() + 3_600_000);
  expect((await send({ token, serial_number: "late", win_amount: 5 })).status).toBe(200);
  vi.setSystemTime(Date.now() + 86_400_000);
  expect((await send({ token, serial_number: "later", win_amount: 5 })).status).toBe(401);
});

it("keeps settlement closed to signed-in members", async () => {
  await database.exec("SET ROLE authenticated");
  try {
    await expect(database.query("SELECT settle_game_round($1,'1000001','802','x',0,5)", [member])).rejects.toThrow(/permission denied/);
  } finally { await database.exec("RESET ROLE"); }
});

it("settles a signed PHP form with the launch token carried in callback_url", async () => {
  const token = await launchToken();
  const raw = new URLSearchParams({ member_account: "1000001", inf_request_id: "php-form", bet: "10.00", win: "20.00" }).toString();
  const time = String(Math.floor(Date.now() / 1000));
  const response = await handleManualGameRequest(new Request(`https://goclub1.com/Callback.php?token=${encodeURIComponent(token)}`, {
    method: "POST", body: raw, headers: { "Content-Type": "application/x-www-form-urlencoded", "X-Game-Timestamp": time,
      "X-Game-Signature": createHmac("sha256", secret).update(`${time}.${raw}`).digest("hex") },
  }));
  expect(await response.json()).toMatchObject({ code: 0, balance: 110 });
  expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
  expect(response.headers.get("Access-Control-Allow-Headers")).toContain("X-Game-Signature");
  expect(await balance()).toBe(110);
});

it("rejects conflicting PHP aliases without changing money", async () => {
  const token = await launchToken();
  for (const change of [{ bet_amount: 10, bet: 20 }, { win_amount: 10, win: 20 }, { inf_request_id: "different" }]) {
    expect((await send({ token, serial_number: "aliases", ...change })).status).toBe(400);
  }
  expect(await balance()).toBe(100);
});

it("rejects a signature with trailing non-hex data and includes CORS on errors", async () => {
  const raw = JSON.stringify({ token: await launchToken(), serial_number: "suffix", win_amount: 20 });
  const time = String(Math.floor(Date.now() / 1000));
  const response = await handleManualGameRequest(new Request("https://goclub1.com/Callback.php", { method: "POST", body: raw,
    headers: { "X-Game-Timestamp": time, "X-Game-Signature": createHmac("sha256", secret).update(`${time}.${raw}`).digest("hex") + "not-hex" },
  }));
  expect(response.status).toBe(401);
  expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
  expect(await balance()).toBe(100);
});

it("requires the signed member when a token is outside the signed body", async () => {
  const token = await launchToken();
  const raw = JSON.stringify({ serial_number: "unbound-member", win_amount: 50 });
  const time = String(Math.floor(Date.now() / 1000));
  const response = await handleManualGameRequest(new Request(`https://goclub1.com/Callback.php?token=${encodeURIComponent(token)}`, {
    method: "POST", body: raw, headers: { "X-Game-Timestamp": time,
      "X-Game-Signature": createHmac("sha256", secret).update(`${time}.${raw}`).digest("hex") },
  }));
  expect(response.status).toBe(400);
  expect(await balance()).toBe(100);
});
