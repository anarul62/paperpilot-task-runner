import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { signGameToken, verifyGameToken } from "./game-token.server";
import { findAccountRow } from "./accounts.server";
import { launchProviderGame } from "./game-provider.server";

function randomMemberCode() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let out = "Member";
  for (let i = 0; i < 8; i += 1) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

async function launchBase(gameId: string, perGameOnly = false) {
  // 1) per-game link set in Admin → Games
  if (gameId) {
    const { data: game } = await supabaseAdmin
      .from("site_games")
      .select("launch_url")
      .eq("game_id", gameId)
      .neq("launch_url", "")
      .limit(1)
      .maybeSingle();
    const perGame = (game?.launch_url ?? "").trim();
    if (perGame) return perGame;
    if (perGameOnly) return "";

    // 2) built-in gameCode → URL map (plain code or its md5)
    const { resolveMappedGameUrl } = await import("./game-map");
    const { md5 } = await import("./md5");
    const mapped = resolveMappedGameUrl(gameId, md5);
    if (mapped) return mapped;
  }

  // 3) global fallback link
  const { data } = await supabaseAdmin
    .from("site_config")
    .select("game_launch_url, api_get_game_url")
    .eq("id", "default")
    .maybeSingle();
  return (data?.api_get_game_url || data?.game_launch_url || "https://trclub.com/").trim();
}

/**
 * Builds the provider launch URL: token carries the member identity, and the
 * provider reports wins/losses back through callback_url.
 */
export async function buildLaunchUrl(input: {
  phone: string;
  gameId: string;
  origin: string;
}) {
  const secret = process.env["GAME_TOKEN_SECRET"];
  if (!secret) throw new Error("গেম টোকেন কনফিগার করা হয়নি");

  const account = await findAccountRow(input.phone);
  if (!account) throw new Error("অ্যাকাউন্ট পাওয়া যায়নি");

  const memberId = /^[1-9]\d*$/.test(account.uid ?? "") ? account.uid : account.phone.replace(/\D/g, "");
  const { data: api } = await supabaseAdmin
    .from("site_config")
    .select("api_get_game_url, api_key, api_secret_key, api_exit_url")
    .eq("id", "default")
    .maybeSingle();
  // Manual games (own launch link set in Admin) always open their own link.
  const manualBase = input.gameId ? await launchBase(input.gameId, true) : "";
  // API launcher: protocol auto-detected from the endpoint (GamingAPI / seamless / token).
  if (!manualBase && api?.api_key && api.api_get_game_url && input.gameId) {
    const url = await launchProviderGame({
      endpoint: api.api_get_game_url,
      apiKey: api.api_key,
      secret: api.api_secret_key ?? "",
      memberId: memberId,
      gameId: input.gameId,
      balance: account.balance ?? 0,
      returnUrl: (api.api_exit_url || "").trim() || input.origin,
    });
    return { url, balance: account.balance ?? 0, memberAccount: memberId };
  }

  const base = manualBase || (await launchBase(input.gameId));
  let url: URL;
  try {
    url = new URL(base);
  } catch {
    throw new Error("গেম লঞ্চ লিংক ভুল আছে (Admin → Games → Game Launch Link)");
  }
  // Pointing the launch link at our own site just reloads this app instead of
  // opening the provider, which looks like "the game does not play".
  const selfHost = (() => {
    try {
      return new URL(input.origin).hostname.replace(/^www\./, "");
    } catch {
      return "";
    }
  })();
  if (url.hostname.replace(/^www\./, "") === selfHost && url.pathname === "/") {
    throw new Error(
      "গেম লঞ্চ লিংক এখনও প্রোভাইডারের লিংক দিয়ে সেট করা হয়নি (Admin → Games → Game Launch Link)",
    );
  }

  const memberAccount = account.uid || account.phone;
  const balance = account.balance ?? 0;
  const token = await signGameToken(
    {
      id: memberAccount,
      mobile: account.phone,
      status: "1",
      expire: Math.floor(Date.now() / 1000) + 60 * 60 * 12,
      codechorkamukala: randomMemberCode(),
      gameId: input.gameId,
    },
    secret,
  );

  url.searchParams.set("token", token);
  url.searchParams.set("member_account", memberAccount);
  url.searchParams.set("callback_url", `${input.origin}/Callback.php`);
  url.searchParams.set("balance", String(balance));
  const { data: cfg } = await supabaseAdmin
    .from("site_config")
    .select("api_exit_url")
    .eq("id", "default")
    .maybeSingle();
  url.searchParams.set("return_url", (cfg?.api_exit_url || "").trim() || input.origin);
  return { url: url.toString(), balance, memberAccount };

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
