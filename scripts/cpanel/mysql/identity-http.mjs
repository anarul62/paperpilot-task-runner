import { IdentityError } from "./identity.mjs";

const COOKIE = "__Host-rdx_member";
const MAX_BODY_BYTES = 8192;

export function canonicalOrigin(siteUrl) {
  const url = new URL(siteUrl);
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash || url.pathname !== "/") {
    throw new Error("SITE_URL must be the website's HTTPS origin");
  }
  return url.origin;
}

function response(data, status = 200, cookie) {
  const headers = new Headers({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" });
  if (cookie) headers.set("set-cookie", cookie);
  return new Response(JSON.stringify(data), { status, headers });
}

function cookieValue(token, maximumAge) {
  return `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maximumAge}`;
}

function readToken(request) {
  const cookies = (request.headers.get("cookie") ?? "").split(";").map((value) => value.trim());
  const tokens = cookies.filter((value) => value.startsWith(`${COOKIE}=`));
  // Ambiguous cookies fail closed rather than choosing an attacker-controlled copy.
  return tokens.length === 1 ? tokens[0]?.slice(COOKIE.length + 1) ?? "" : "";
}

async function input(request, fields) {
  if (request.headers.get("content-type")?.split(";")[0]?.trim() !== "application/json") {
    throw new IdentityError("invalid_input", "JSON request required");
  }
  const reader = request.body?.getReader();
  if (!reader) throw new IdentityError("invalid_input", "Request body required");
  const chunks = [];
  let length = 0;
  try {
    for (;;) {
      const next = await reader.read();
      if (next.done) break;
      length += next.value.byteLength;
      if (length > MAX_BODY_BYTES) {
        await reader.cancel();
        throw new IdentityError("invalid_input", "Request is too large");
      }
      chunks.push(next.value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  let data;
  try { data = JSON.parse(new TextDecoder().decode(bytes)); }
  catch { throw new IdentityError("invalid_input", "Invalid JSON request"); }
  if (!data || typeof data !== "object" || Array.isArray(data)
    || Object.keys(data).some((key) => !fields.includes(key))
    || Object.values(data).some((value) => typeof value !== "string")) {
    throw new IdentityError("invalid_input", "Invalid input fields");
  }
  return data;
}

/** Narrow handler for the standalone target, not a public generic DB proxy.
 * address comes from a trusted server socket only, never a forwarded header.
 * The current managed application does not mount this handler yet.
 */
export function identityHttpHandler(identity, siteUrl) {
  const origin = canonicalOrigin(siteUrl);
  return async (request, address = "none") => {
    const path = new URL(request.url).pathname;
    const known = ["/api/member/session", "/api/member/register", "/api/member/login", "/api/member/logout", "/api/member/profile", "/api/member/password"];
    if (!known.includes(path)) return response({ error: "Not found" }, 404);
    const read = path === "/api/member/session";
    if (request.method !== (read ? "GET" : "POST")) return response({ error: "Method not allowed" }, 405);
    // The configured public origin handles HTTPS termination without trusting
    // arbitrary forwarded-host/proto headers from visitors.
    if (!read && request.headers.get("origin") !== origin) return response({ error: "Request origin refused" }, 403);
    if (request.headers.get("sec-fetch-site") === "cross-site") return response({ error: "Cross-site request refused" }, 403);
    const token = readToken(request);
    try {
      if (read) return response({ account: await identity.account(token) });
      if (path === "/api/member/logout") {
        await identity.logout(token);
        return response({ signedOut: true }, 200, cookieValue("", 0));
      }
      if (path === "/api/member/login" || path === "/api/member/register") {
        const data = await input(request, ["phone", "password"]);
        if (!data.phone || !data.password) throw new IdentityError("invalid_input", "Mobile number and password required");
        const result = path.endsWith("register") ? await identity.register(data, address) : await identity.login(data, address);
        return response({ account: result.account }, path.endsWith("register") ? 201 : 200, cookieValue(result.token, result.expiresIn));
      }
      if (path === "/api/member/profile") {
        const data = await input(request, ["nickname", "wallet"]);
        return response({ account: await identity.updateProfile(token, data) });
      }
      const data = await input(request, ["currentPassword", "password"]);
      if (!data.currentPassword || !data.password) throw new IdentityError("invalid_input", "Current and new passwords required");
      await identity.changePassword(token, data.currentPassword, data.password, address);
      return response({ changed: true, signInAgain: true }, 200, cookieValue("", 0));
    } catch (error) {
      if (error instanceof IdentityError) {
        const status = error.code === "unauthorized" || error.code === "invalid_credentials" ? 401
          : error.code === "attempts_exceeded" ? 429 : error.code === "account_exists" ? 409 : 400;
        return response({ error: error.message, code: error.code }, status);
      }
      return response({ error: "Account service is unavailable" }, 503);
    }
  };
}