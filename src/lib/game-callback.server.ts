import { z } from "zod";

const num = z.coerce.number().min(-100000000).max(100000000);
const memberId = z.union([z.string(), z.number().int().nonnegative()]).transform(String).pipe(z.string().max(80));

const schema = z.object({
  token: z.string().max(4000).optional(),
  member_account: memberId.default(""),
  uid: memberId.optional(),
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
      "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Game-Timestamp, X-Game-Signature",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Cache-Control": "no-store",
    },
  });
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Manual game callback (Callback.php compatible).
 * Reads only the signed launch identity’s balance in the PHP response shape.
 * Never accepts player tokens as authorization for bet/win settlement.
 */
export async function handleManualGameCallback(payload: unknown) {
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
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: account, error } = await supabaseAdmin.from("app_accounts")
    .select("uid,balance").eq("user_id", claims.userId).eq("uid", claims.id).maybeSingle();
  if (error) return reply({ code: 1, msg: "Balance lookup failed", balance: 0, credit_amount: 0 }, 500);
  if (!account) return reply({ code: 1, msg: "User not found", balance: 0, credit_amount: 0 }, 404);
  const balance = round2(account.balance ?? 0);
  // Read authority is owner-scoped. It is NOT proof of a provider bet/win.
  // A rejected request must not replace the game's display with a false zero.
  if (d.balance !== undefined || d.amount !== undefined || [d.bet_amount, d.bet, d.win_amount, d.win].some((value) => value !== undefined && value !== 0)) {
    return reply({ code: 1, msg: "Wallet settlement requires verified provider authentication", balance, credit_amount: balance }, 503);
  }
  return reply({ code: 0, msg: "Success", balance, credit_amount: balance });
}

/** Signed game-server events may move money; everything else stays read-only. */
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
  // Do not invoke the manual verifier or query any account on this path.
  // No provider-specific callback authentication contract is configured yet.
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
        // Consume the body once. PHP clients may send JSON as text/plain or
        // without a Content-Type; formData() would consume and lose it.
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
