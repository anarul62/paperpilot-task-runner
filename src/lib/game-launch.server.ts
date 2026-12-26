import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { createManualBalanceLaunch } from "./manual-game-balance.server";
import { findAccountRow } from "./accounts.server";
import { launchProviderGame } from "./game-provider.server";
import { resolveMappedGameCode, resolveMappedGameUrl } from "./game-map";
import { md5 } from "./md5";

/** Validate external navigation; manual balance capabilities never authorize wallet writes. */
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
  userId?: string;
  gameId: string;
  origin: string;
  game?: { launch_url: string; locked: boolean };
}) {
  const account = await findAccountRow(input.phone);
  if (!account) throw new Error("অ্যাকাউন্ট পাওয়া যায়নি");
  const gameId = resolveMappedGameCode(input.gameId, md5) || input.gameId.trim();
  let game = input.game;
  if (!game && gameId) {
    const { data, error } = await supabaseAdmin.from("site_games")
      .select("launch_url, locked").eq("game_id", gameId).limit(1).maybeSingle();
    if (error) throw new Error("গেমের তথ্য পাওয়া যায়নি");
    if (data) game = data;
  }
  if (game?.locked) throw new Error("এই গেমটি এখন লক করা আছে");
  const balance = account.balance ?? 0;
  const memberAccount = account.uid || account.phone;
  const manualBase = (game?.launch_url ?? "").trim();
  if (manualBase) return { url: await createManualBalanceLaunch(manualGameUrl(manualBase, input.origin), account, input.origin, gameId, input.userId ?? ""), balance, memberAccount };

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
  const base = resolveMappedGameUrl(gameId, md5) || (api?.game_launch_url ?? "").trim();
  if (!base) throw new Error("গেম লিংক সেট করা নেই (Admin → Games → Game Launch Link)");
  return { url: await createManualBalanceLaunch(manualGameUrl(base, input.origin), account, input.origin, gameId, input.userId ?? ""), balance, memberAccount };
}

/** Legacy wallet entry stays closed; a player token never authorizes money movement. */
export async function applyGameCallback(input: {
  token: string;
  memberAccount: string;
  balance?: number | undefined;
  amount?: number | undefined;
}) {
  if (!input.token) return { ok: false as const, error: "invalid_token" };
  return { ok: false as const, error: "provider_verification_required" };
}
