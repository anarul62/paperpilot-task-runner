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
    },
  });
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Provider wallet callback (Callback.php compatible).
 * Deducts bets, credits wins, de-duplicates by serial_number and always
 * answers { code, msg, balance, credit_amount }.
 */
export async function handleGameCallback(payload: unknown) {
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    return reply({ code: 1, msg: "Invalid payload", balance: 0, credit_amount: 0 }, 400);
  }
  const d = parsed.data;

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  // Identify the player: member_account / uid, or the token identity.
  let member = (d.member_account || d.uid || "").trim();
  if (!member && d.token) {
    const secret = process.env["GAME_TOKEN_SECRET"];
    if (secret) {
      const { verifyGameToken } = await import("./game-token.server");
      const claims = await verifyGameToken(d.token, secret);
      if (claims) member = claims.id ?? "";
    }
  }
  if (!member) {
    return reply({ code: 1, msg: "Missing member_account", balance: 0, credit_amount: 0 }, 400);
  }

  const betAmount = round2(Math.abs(d.bet_amount ?? d.bet ?? 0));
  const winAmount = round2(Math.abs(d.win_amount ?? d.win ?? 0));
  const serial = (d.serial_number || d.inf_request_id || "").trim();
  const gameCode = (d.game_uid ?? d.game_code ?? "").trim();

  // Duplicate transaction → return the cached balance.
  if (serial) {
    const { data: dup } = await supabaseAdmin
      .from("game_bet_logs")
      .select("balance_after")
      .eq("serial_number", serial)
      .maybeSingle();
    if (dup) {
      const bal = round2(dup.balance_after ?? 0);
      return reply({ code: 0, msg: "Success", balance: bal, credit_amount: bal });
    }
  }

  const { data: account } = await supabaseAdmin
    .from("app_accounts")
    .select("phone, uid, balance")
    .or(`uid.eq.${member},phone.eq.${member}`)
    .limit(1)
    .maybeSingle();

  if (!account) {
    return reply({ code: 1, msg: "User not found", balance: 0, credit_amount: 0 }, 404);
  }

  const current = round2(account.balance ?? 0);

  // Absolute balance push from the provider.
  if (d.balance !== undefined) {
    const next = round2(Math.max(0, d.balance));
    await supabaseAdmin
      .from("app_accounts")
      .update({ balance: next, last_seen: new Date().toISOString() })
      .eq("phone", account.phone);
    return reply({ code: 0, msg: "Success", balance: next, credit_amount: next });
  }

  const delta = d.amount !== undefined ? round2(d.amount) : round2(winAmount - betAmount);

  // Balance check only.
  if (betAmount === 0 && winAmount === 0 && d.amount === undefined) {
    return reply({ code: 0, msg: "Success", balance: current, credit_amount: current });
  }

  if (betAmount > 0 && current < betAmount) {
    return reply({ code: 1, msg: "Insufficient balance", balance: current, credit_amount: current });
  }

  const next = round2(Math.max(0, current + delta));

  const { error: updateError } = await supabaseAdmin
    .from("app_accounts")
    .update({ balance: next, last_seen: new Date().toISOString() })
    .eq("phone", account.phone);

  if (updateError) {
    return reply({ code: 1, msg: "Transaction Failed", balance: current, credit_amount: current }, 500);
  }

  await supabaseAdmin.from("game_bet_logs").insert({
    user_id: account.uid || account.phone,
    phone: account.phone,
    game_code: gameCode,
    bet_amount: betAmount,
    win_amount: winAmount,
    profit_loss: round2(winAmount - betAmount),
    balance_before: current,
    balance_after: next,
    serial_number: serial || null,
    game_round: (d.game_round ?? "").slice(0, 200),
    currency_code: (d.currency_code ?? "BDT").slice(0, 10),
  });

  return reply({ code: 0, msg: "Success", balance: next, credit_amount: next });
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
