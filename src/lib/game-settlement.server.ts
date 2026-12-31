import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

const money = z.coerce.number().min(0).max(100_000_000).refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6);
const roundSchema = z.object({
  token: z.string().min(1).max(4000),
  serial_number: z.string().trim().min(1).max(100),
  bet_amount: money.default(0),
  win_amount: money.default(0),
  member_account: z.union([z.string(), z.number()]).transform(String).optional(),
  game_round: z.union([z.string(), z.number()]).transform(String).pipe(z.string().max(200)).default(""),
  currency_code: z.literal("BDT").default("BDT"),
  // An absolute balance could erase a deposit or reward credited during play.
  balance: z.never().optional(),
  amount: z.never().optional(),
});
const resultSchema = z.object({ result: z.string(), balance: z.coerce.number().default(0) });

const MAX_AGE_SECONDS = 300;
const outcomes: Record<string, { code: 0 | 1; msg: string; status: number }> = {
  settled: { code: 0, msg: "Success", status: 200 },
  duplicate: { code: 0, msg: "Success", status: 200 },
  insufficient: { code: 1, msg: "Insufficient balance", status: 200 },
  conflict: { code: 1, msg: "Serial number already used", status: 409 },
  demo_account: { code: 1, msg: "Demo account", status: 403 },
  no_account: { code: 1, msg: "User not found", status: 404 },
  invalid: { code: 1, msg: "Invalid payload", status: 400 },
};

function answer(code: 0 | 1, msg: string, status: number, balance = 0) {
  return Response.json({ ok: code === 0, code, msg, balance, credit_amount: balance }, { status, headers: { "Cache-Control": "no-store" } });
}

function signatureMatches(request: Request, body: string, secret: string) {
  const time = request.headers.get("x-game-timestamp") ?? "";
  if (!/^\d{10}$/.test(time) || Math.abs(Date.now() / 1000 - Number(time)) > MAX_AGE_SECONDS) return false;
  const expected = createHmac("sha256", secret).update(`${time}.${body}`).digest();
  const given = Buffer.from((request.headers.get("x-game-signature") ?? "").trim(), "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Applies one bet/win reported by the game's own server, exactly once. */
export async function handleSignedGameRound(request: Request) {
  if (request.method !== "POST") return answer(1, "POST required", 405);
  const secret = process.env["GAME_CALLBACK_SECRET"] ?? "";
  if (secret.length < 32) return answer(1, "Signed game callback is not configured", 503);
  const body = await request.text();
  if (!signatureMatches(request, body, secret)) return answer(1, "Invalid signature", 401);

  let json: unknown;
  try { json = JSON.parse(body); } catch { return answer(1, "Invalid payload", 400); }
  const parsed = roundSchema.safeParse(json);
  if (!parsed.success) return answer(1, "Invalid payload", 400);
  const round = parsed.data;

  const { verifySettlementLaunch } = await import("./manual-game-balance.server");
  const launch = await verifySettlementLaunch(round.token);
  if (!launch) return answer(1, "Invalid launch token", 401);
  if (round.member_account && round.member_account !== launch.id) return answer(1, "Member mismatch", 403);

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("settle_game_round", {
    p_user_id: launch.userId, p_uid: launch.id, p_game_code: launch.gameId, p_serial: round.serial_number,
    p_bet: round.bet_amount, p_win: round.win_amount, p_round: round.game_round,
  });
  const saved = resultSchema.safeParse(data);
  const outcome = saved.success ? outcomes[saved.data.result] : undefined;
  if (error || !saved.success || !outcome) {
    console.error("[game-callback] settlement failed", error?.message ?? "unexpected result");
    return answer(1, "Transaction failed, retry", 500);
  }
  return answer(outcome.code, outcome.msg, outcome.status, saved.data.balance);
}
