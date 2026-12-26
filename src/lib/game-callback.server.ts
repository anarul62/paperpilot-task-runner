import { z } from "zod";

const num = z.coerce.number().min(-100000000).max(100000000);

const schema = z.object({
  token: z.string().max(4000).optional(),
  member_account: z.string().max(80).default(""),
  uid: z.string().max(80).optional(),
  game_uid: z.string().max(120).optional(),
  game_code: z.string().max(120).optional(),
  bet_amount: num.optional(),
  win_amount: num.optional(),
  bet: num.optional(),
  win: num.optional(),
  amount: num.optional(),
  balance: num.optional(),
  serial_number: z.string().max(200).optional(),
  inf_request_id: z.string().max(200).optional(),
  game_round: z.string().max(200).optional(),
  currency_code: z.string().max(10).optional(),
});

type Reply = { code: 0 | 1; msg: string; balance: number; credit_amount: number };

function reply(payload: Reply, status = 200) {
  return Response.json({ ok: payload.code === 0, ...payload }, {
    status,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Cache-Control": "no-store",
    },
  });
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Provider wallet callback (Callback.php compatible).
 * Reads only the signed launch identity’s balance in the PHP response shape.
 * Never accepts player tokens as authorization for bet/win settlement.
 */
export async function handleGameCallback(payload: unknown) {
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    return reply({ code: 1, msg: "Invalid payload", balance: 0, credit_amount: 0 }, 400);
  }
  const d = parsed.data;
  const { verifyManualBalanceToken } = await import("./manual-game-balance.server");
  const claims = await verifyManualBalanceToken(d.token ?? "");
  if (!claims) return reply({ code: 1, msg: "Invalid balance token", balance: 0, credit_amount: 0 }, 401);
  const member = (d.member_account || d.uid || claims.id).trim();
  if (member !== claims.id || (d.uid && d.uid !== claims.id)) {
    return reply({ code: 1, msg: "Member mismatch", balance: 0, credit_amount: 0 }, 403);
  }
  // Possession of a player launch token is NOT proof of a provider bet/win.
  if (d.balance !== undefined || d.amount !== undefined || (d.bet_amount ?? d.bet ?? 0) !== 0 || (d.win_amount ?? d.win ?? 0) !== 0) {
    return reply({ code: 1, msg: "Wallet settlement requires verified provider authentication", balance: 0, credit_amount: 0 }, 503);
  }
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: account, error } = await supabaseAdmin.from("app_accounts")
    .select("uid,balance").eq("user_id", claims.userId).eq("uid", claims.id).maybeSingle();
  if (error) return reply({ code: 1, msg: "Balance lookup failed", balance: 0, credit_amount: 0 }, 500);
  if (!account) return reply({ code: 1, msg: "User not found", balance: 0, credit_amount: 0 }, 404);
  const balance = round2(account.balance ?? 0);
  return reply({ code: 0, msg: "Success", balance, credit_amount: balance });
}

export function callbackOptions() {
  return reply({ code: 0, msg: "OK", balance: 0, credit_amount: 0 }, 200);
}

export async function readCallbackPayload(request: Request) {
  const query = Object.fromEntries(new URL(request.url).searchParams.entries());
  if (request.method === "GET") return query;
  const type = request.headers.get("content-type") ?? "";
  try {
    if (type.includes("application/json")) {
      return { ...query, ...(await request.json()) };
    }
    const form = await request.formData();
    return { ...query, ...Object.fromEntries(form.entries()) };
  } catch {
    try {
      const text = await request.text();
      return { ...query, ...JSON.parse(text) };
    } catch {
      return query;
    }
  }
}
