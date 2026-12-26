import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { verifyGameToken } from "./game-token.server";
import { findAccountRow } from "./accounts.server";
import { launchProviderGame } from "./game-provider.server";

/** Manual links are navigation only; they never authorize wallet callbacks. */
export function manualGameUrl(base: string, origin: string) {
  let url: URL;
  try { url = new URL(base); } catch {
    throw new Error("গেম লঞ্চ লিংক ভুল আছে (Admin → Games → Game Launch Link)");
  }
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("গেমের জন্য সঠিক HTTP/HTTPS লিংক দিন");
  }
  if (url.hostname.replace(/^www\./, "") === new URL(origin).hostname.replace(/^www\./, "")) {
    throw new Error("গেম লঞ্চ লিংকে নিজের সাইট নয়, গেমের লিংক দিন");
  }
  return url.toString();
}

export async function buildLaunchUrl(input: {
  phone: string;
  gameId: string;
  origin: string;
  game?: { launch_url: string; locked: boolean };
}) {
  const account = await findAccountRow(input.phone);
  if (!account) throw new Error("অ্যাকাউন্ট পাওয়া যায়নি");
  let game = input.game;
  if (!game && input.gameId) {
    const { data, error } = await supabaseAdmin.from("site_games")
      .select("launch_url, locked").eq("game_id", input.gameId).limit(1).maybeSingle();
    if (error) throw new Error("গেমের তথ্য পাওয়া যায়নি");
    if (data) game = data;
  }
  if (game?.locked) throw new Error("এই গেমটি এখন লক করা আছে");
  const balance = account.balance ?? 0;
  const memberAccount = account.uid || account.phone;
  const manualBase = (game?.launch_url ?? "").trim();
  if (manualBase) return { url: manualGameUrl(manualBase, input.origin), balance, memberAccount };

  const { data: api, error } = await supabaseAdmin.from("site_config")
    .select("api_get_game_url, api_key, api_secret_key, api_exit_url, game_launch_url")
    .eq("id", "default").maybeSingle();
  if (error) throw new Error("গেম সেটিং পাওয়া যায়নি");
  if (api?.api_key && api.api_get_game_url && input.gameId) {
    const { providerVerificationReady } = await import("./provider-readiness");
    if (!providerVerificationReady()) throw new Error("Payments and game play are not enabled: provider setup and verification are required.");
    const url = await launchProviderGame({
      endpoint: api.api_get_game_url, apiKey: api.api_key,
      secret: api.api_secret_key ?? "", memberId: memberAccount,
      gameId: input.gameId, balance,
      returnUrl: (api.api_exit_url || "").trim() || input.origin,
    });
    return { url, balance, memberAccount };
  }
  const { resolveMappedGameUrl } = await import("./game-map");
  const { md5 } = await import("./md5");
  const base = resolveMappedGameUrl(input.gameId, md5) || (api?.game_launch_url ?? "").trim();
  if (!base) throw new Error("গেম লিংক সেট করা নেই (Admin → Games → Game Launch Link)");
  return { url: manualGameUrl(base, input.origin), balance, memberAccount };
}

/**
 * Applies a provider callback (Callback.php style): verifies the token, then
 * stores either an absolute balance or applies a win/bet amount delta.
 */
export async function applyGameCallback(input: {
  token: string;
  memberAccount: string;
  balance?: number | undefined;
  amount?: number | undefined;
}) {
  const secret = process.env["GAME_TOKEN_SECRET"];
  if (!secret) return { ok: false as const, error: "not_configured" };

  const claims = await verifyGameToken(input.token, secret);
  if (!claims) return { ok: false as const, error: "invalid_token" };
  if (input.memberAccount && claims.id !== input.memberAccount) {
    return { ok: false as const, error: "member_mismatch" };
  }

  const account = await findAccountRow(claims.mobile);
  if (!account) return { ok: false as const, error: "account_not_found" };

  let next: number;
  if (typeof input.balance === "number" && Number.isFinite(input.balance)) {
    next = input.balance;
  } else if (typeof input.amount === "number" && Number.isFinite(input.amount)) {
    next = account.balance ?? 0 + input.amount;
  } else {
    return { ok: false as const, error: "invalid_balance" };
  }
  if (next < 0) next = 0;
  next = Math.round(next * 100) / 100;

  const { error } = await supabaseAdmin
    .from("app_accounts")
    .update({ balance: next, last_seen: new Date().toISOString() })
    .eq("phone", claims.mobile);
  if (error) return { ok: false as const, error: "update_failed" };
  return { ok: true as const, balance: next };
}
