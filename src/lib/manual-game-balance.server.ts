import { signGameToken, verifyGameToken } from "./game-token.server";

const purpose = "manual-game:balance-read:v1";

/** A purpose-separated key: never expose or reuse the panel/login token. */
async function balanceKey() {
  const secret = process.env["GAME_TOKEN_SECRET"] || process.env["ADMIN_SESSION_SECRET"];
  if (!secret) return null;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(purpose));
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function createManualBalanceLaunch(base: string, account: { uid: string; balance: number }, origin: string, gameId: string, userId: string) {
  const secret = await balanceKey();
  if (!secret || !userId || !account.uid) throw new Error("নিরাপদ গেম ব্যালেন্স সংযোগ প্রস্তুত নেই");
  const now = Math.floor(Date.now() / 1000);
  const token = await signGameToken({ id: account.uid, mobile: "", sub: userId, status: purpose, expire: now + 6 * 3600, iat: now, game_id: gameId, game_origin: new URL(base).origin }, secret);
  // Carry the scoped token in callback_url as well: PHP-style callbacks may
  // omit token from their JSON body. It cannot set an absolute balance; real
  // money events additionally require a game-server signature or callback key.
  const callback = new URL("/api/public/game/Callback.php", origin);
  callback.searchParams.set("token", token);
  const url = new URL(base);
  url.searchParams.set("token", token);
  url.searchParams.set("member_account", account.uid);
  url.searchParams.set("balance", (Math.round(account.balance * 100) / 100).toFixed(2));
  url.searchParams.set("callback_url", callback.toString());
  url.searchParams.set("return_url", new URL(origin).origin);
  return url.toString();
}

export async function verifyManualBalanceToken(token: string) {
  const secret = await balanceKey();
  if (!secret || !token) return null;
  try {
    const claims = await verifyGameToken(token, secret);
    if (!claims || claims.status !== purpose || typeof claims["sub"] !== "string" || !claims["sub"] || claims.expire <= Math.floor(Date.now() / 1000)) return null;
    return { id: claims.id, userId: claims["sub"], gameOrigin: typeof claims["game_origin"] === "string" ? claims["game_origin"] : "" };
  } catch {
    return null;
  }
}

/**
 * Identifies the member and game for a request the game server has already signed.
 * A round can finish after the launch token lapses, so it stays usable for 12 hours
 * here. On its own this token still never authorizes a wallet change.
 */
export async function verifySettlementLaunch(token: string) {
  const secret = await balanceKey();
  if (!secret || !token) return null;
  try {
    const claims = await verifyGameToken(token, secret, 12 * 3600);
    if (!claims || claims.status !== purpose || typeof claims["sub"] !== "string" || !claims["sub"]) return null;
    if (typeof claims["game_id"] !== "string" || !claims["game_id"]) return null;
    return { id: claims.id, userId: claims["sub"], gameId: claims["game_id"], gameOrigin: typeof claims["game_origin"] === "string" ? claims["game_origin"] : "" };
  } catch {
    return null;
  }
}
