import { z } from "zod";

const num = z.coerce.number().min(-100000000).max(100000000);
const memberId = z.union([z.string(), z.number().int().nonnegative()]).transform(String).pipe(z.string().max(80));

const schema = z.object({
  token: z.string().max(4000).optional(),
  member_account: memberId.default(""),
  uid: memberId.optional(),
  game_uid: z.string().max(120).optional(),
  game_code: z.string().max(120).optional(),
  key: z.string().max(256).optional(),
  callback_key: z.string().max(256).optional(),
  bet_amount: num.optional(),
  win_amount: num.optional(),
  bet: num.optional(),
  win: num.optional(),
  amount: num.optional(),
  balance: num.optional(),
  serial_number: z.string().max(200).optional(),
  inf_request_id: z.string().max(200).optional(),
  game_round: memberId.optional(),
  currency_code: z.string().max(10).optional(),
});

type CallbackData = z.infer<typeof schema>;
type Reply = { code: 0 | 1; msg: string; balance: number; credit_amount: number };

function reply(payload: Reply, status = 200) {
  return Response.json({ ok: payload.code === 0, ...payload }, {
    status,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Game-Timestamp, X-Game-Signature",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Cache-Control": "no-store",
    },
  });
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const resultSchema = z.object({ result: z.string(), balance: z.coerce.number().default(0) });

function moneyFields(data: CallbackData) {
  if (data.bet_amount !== undefined && data.bet !== undefined && data.bet_amount !== data.bet) return null;
  if (data.win_amount !== undefined && data.win !== undefined && data.win_amount !== data.win) return null;
  return { bet: data.bet_amount ?? data.bet ?? 0, win: data.win_amount ?? data.win ?? 0 };
}

function eventSerial(data: CallbackData) {
  if (data.serial_number && data.inf_request_id && data.serial_number !== data.inf_request_id) return null;
  return (data.serial_number ?? data.inf_request_id ?? "").trim();
}

/** Largest win per bet for games that publish no round data to check against. */
const MAX_UNVERIFIED_MULTIPLIER = 100;

async function winLimit(gameOrigin: string, gameRound: string) {
  const { checkAviatorRound } = await import("./aviator-round.server");
  const round = await checkAviatorRound(gameOrigin, gameRound);
  if (round === "unsupported") return MAX_UNVERIFIED_MULTIPLIER;
  return round?.maxMultiplier ?? null;
}

async function keyedCallback(key: string) {
  if (!key) return false;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("manual_game_callback_settings")
    .select("key_hash").eq("id", "default").maybeSingle();
  if (error || !data) return false;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return hash === data.key_hash;
}

function settlementReply(result: unknown) {
  const saved = resultSchema.safeParse(result);
  if (!saved.success) return null;
  const outcomes: Record<string, { code: 0 | 1; msg: string; status: number }> = {
    settled: { code: 0, msg: "Success", status: 200 },
    duplicate: { code: 0, msg: "Success", status: 200 },
    insufficient: { code: 1, msg: "Insufficient balance", status: 200 },
    conflict: { code: 1, msg: "Serial number already used", status: 409 },
    no_account: { code: 1, msg: "User not found", status: 404 },
    invalid: { code: 1, msg: "Invalid payload", status: 400 },
    unverified: { code: 1, msg: "Round or bet could not be verified", status: 200 },
    key_required: { code: 1, msg: "Game callback key required", status: 403 },
  };
  const outcome = outcomes[saved.data.result];
  return outcome ? reply({ ...outcome, balance: round2(saved.data.balance), credit_amount: round2(saved.data.balance) }, outcome.status) : null;
}

/**
 * Manual game callback (Callback.php compatible).
 * Zero bet/win requests read the signed launch identity's balance. The owner chose
 * keyless settlement for manual games: a valid launch token moves the member's own
 * wallet. The player can read that token, so every win must match a recorded,
 * unpaid bet and stay within a multiplier limit.
 */
export async function handleManualGameCallback(payload: unknown) {
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    return reply({ code: 1, msg: "Invalid payload", balance: 0, credit_amount: 0 }, 400);
  }
  const d = parsed.data;
  const { verifyManualBalanceToken, verifySettlementLaunch } = await import("./manual-game-balance.server");
  const claims = await verifyManualBalanceToken(d.token ?? "");
  if (!claims) return reply({ code: 1, msg: "Invalid balance token", balance: 0, credit_amount: 0 }, 401);
  const member = (d.member_account || d.uid || claims.id).trim();
  if (member !== claims.id || (d.uid && d.uid !== claims.id)) {
    return reply({ code: 1, msg: "Member mismatch", balance: 0, credit_amount: 0 }, 403);
  }
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: account, error } = await supabaseAdmin.from("app_accounts")
    .select("uid,balance,demo").eq("user_id", claims.userId).eq("uid", claims.id).maybeSingle();
  if (error) return reply({ code: 1, msg: "Balance lookup failed", balance: 0, credit_amount: 0 }, 500);
  if (!account) return reply({ code: 1, msg: "User not found", balance: 0, credit_amount: 0 }, 404);
  const balance = round2(account.balance ?? 0);
  const amounts = moneyFields(d);
  const serial = eventSerial(d);
  if (!amounts || serial === null) return reply({ code: 1, msg: "Conflicting callback fields", balance, credit_amount: balance }, 400);

  const moneyRequested = d.balance !== undefined || d.amount !== undefined
    || [d.bet_amount, d.bet, d.win_amount, d.win].some((value) => value !== undefined && value !== 0);
  if (!moneyRequested) return reply({ code: 0, msg: "Success", balance, credit_amount: balance });
  if (d.balance !== undefined || d.amount !== undefined) {
    return reply({ code: 1, msg: "Absolute balance updates are not allowed", balance, credit_amount: balance }, 400);
  }
  if (!serial) return reply({ code: 1, msg: "serial_number is required", balance, credit_amount: balance }, 400);
  if (amounts.bet < 0 || amounts.win < 0 || amounts.bet + amounts.win === 0
    || amounts.bet !== round2(amounts.bet) || amounts.win !== round2(amounts.win)) {
    return reply({ code: 1, msg: "Invalid bet or win amount", balance, credit_amount: balance }, 400);
  }

  const launch = await verifySettlementLaunch(d.token ?? "");
  if (!launch) return reply({ code: 1, msg: "Invalid launch token", balance, credit_amount: balance }, 401);
  const key = d.key ?? d.callback_key ?? "";
  if (d.key && d.callback_key && d.key !== d.callback_key) {
    return reply({ code: 1, msg: "Conflicting callback keys", balance, credit_amount: balance }, 400);
  }
  const demo = account.demo;
  const keyed = await keyedCallback(key);
  // Manual game amounts are website wallet units, not an FX instruction. The
  // supplied game labels its values INR, so do not let that label change BDT logs.
  const currency = "BDT";
  let result: unknown;
  let rpcError: { message?: string } | null = null;

  if (demo || keyed) {
    const response = await supabaseAdmin.rpc("settle_manual_game_event", {
      p_uid: claims.id, p_serial: serial, p_game_code: launch.gameId, p_round: d.game_round ?? "",
      p_bet: amounts.bet, p_win: amounts.win, p_currency: currency, p_demo_only: demo && !keyed,
    });
    result = response.data;
    rpcError = response.error;
  } else {
    const gameRound = (d.game_round ?? "").trim();
    const limit = amounts.win > 0 ? await winLimit(launch.gameOrigin, gameRound) : 1;
    const combined = amounts.bet > 0 && amounts.win > 0;
    if (limit === null || (combined && amounts.win > round2(amounts.bet * limit) + 0.01)) {
      return reply({ code: 1, msg: "Round or bet could not be verified", balance, credit_amount: balance });
    }
    const response = combined
      // One event carrying both sides is its own bet; nothing else can claim it.
      ? await supabaseAdmin.rpc("settle_manual_game_event", {
        p_uid: claims.id, p_serial: serial, p_game_code: launch.gameId, p_round: gameRound,
        p_bet: amounts.bet, p_win: amounts.win, p_currency: currency, p_demo_only: false,
      })
      : await supabaseAdmin.rpc("settle_verified_round_event", {
        p_uid: claims.id, p_serial: serial, p_game_code: launch.gameId, p_rounds: [gameRound],
        p_bet: amounts.bet, p_win: amounts.win, p_currency: currency, p_max_multiplier: limit,
      });
    result = response.data;
    rpcError = response.error;
  }

  if (rpcError) {
    console.error("[game-callback] manual settlement failed", rpcError.message ?? "database error");
    return reply({ code: 1, msg: "Transaction failed, retry", balance, credit_amount: balance }, 500);
  }
  return settlementReply(result) ?? reply({ code: 1, msg: "Transaction failed, retry", balance, credit_amount: balance }, 500);
}

/** Signed game-server events may move money; everything else uses the compatible callback above. */
export async function handleManualGameRequest(request: Request) {
  if (request.headers.has("x-game-signature")) {
    const { handleSignedGameRound } = await import("./game-settlement.server");
    return handleSignedGameRound(request);
  }
  return handleManualGameCallback(await readCallbackPayload(request));
}

/** Compatibility for existing internal callers; public API routes never use it. */
export const handleGameCallback = handleManualGameCallback;

/** API provider events require their own verified contract, not a player capability. */
export async function handleApiGameCallback(payload: unknown) {
  const parsed = schema.safeParse(payload);
  return Response.json({
    ok: false,
    code: 1,
    msg: parsed.success ? "API game callback requires verified provider authentication" : "Invalid payload",
  }, {
    status: parsed.success ? 503 : 400,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Game-Timestamp, X-Game-Signature",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Cache-Control": "no-store",
    },
  });
}

export function callbackOptions() {
  return reply({ code: 0, msg: "OK", balance: 0, credit_amount: 0 }, 200);
}

export async function readCallbackPayload(request: Request) {
  const query = Object.fromEntries(new URL(request.url).searchParams.entries());
  const type = request.headers.get("content-type") ?? "";
  let body: unknown = {};
  try {
    if (request.method !== "GET") {
      if (type.includes("multipart/form-data")) {
        body = Object.fromEntries((await request.formData()).entries());
      } else {
        const text = await request.text();
        if (text.trim()) {
          body = type.includes("application/x-www-form-urlencoded")
            ? Object.fromEntries(new URLSearchParams(text))
            : JSON.parse(text);
        }
      }
    }
  } catch {
    return null;
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const payload: Record<string, unknown> = { ...query, ...body };
  const bearer = /^Bearer\s+(\S+)$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!payload["token"] && bearer) payload["token"] = bearer;
  return payload;
}
