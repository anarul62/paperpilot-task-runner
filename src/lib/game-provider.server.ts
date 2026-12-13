type LaunchInput = {
  endpoint: string;
  apiKey: string;
  memberId: string;
  gameId: string;
  balance: number;
  returnUrl: string;
};

export function providerLaunchPayload(input: LaunchInput) {
  const path = new URL(input.endpoint).pathname.replace(/\/$/, "");
  if (path.endsWith("/functions/v1/game-api")) {
    return {
      action: "game_launch",
      api_key: input.apiKey,
      member_id: input.memberId,
      game_uid: input.gameId,
      credit_amount: String(input.balance),
      return_url: input.returnUrl,
      platform: "desktop",
      language: "en",
    };
  }
  return {
    token: input.apiKey,
    user_id: input.memberId,
    balance: input.balance,
    game_uid: input.gameId,
    language: "en",
    return: input.returnUrl,
  };
}

export function providerLaunchResult(value: unknown) {
  if (!value || typeof value !== "object") return { error: "গেম প্রোভাইডারের উত্তর সঠিক নয়" };
  const row = parseMigrationValue0(value);
  const data = row["data"] && typeof row["data"] === "object" ? parseMigrationValue1(row["data"]) : {};
  const nested = data["payload"] && typeof data["payload"] === "object" ? parseMigrationValue2(data["payload"]) : {};
  const payload = row["payload"] && typeof row["payload"] === "object" ? parseMigrationValue3(row["payload"]) : {};
  if (row["code"] != null && Number(row["code"]) !== 0) {
    return { error: typeof row["msg"] === "string" ? row["msg"] : typeof row["message"] === "string" ? row["message"] : "গেম চালু করা যায়নি" };
  }
  const candidate = nested["game_launch_url"] ?? data["game_launch_url"] ?? data["url"] ?? payload["game_launch_url"];
  if (typeof candidate === "string") {
    try {
      const url = new URL(candidate);
      if (url.protocol === "https:" || url.protocol === "http:") return { url: url.toString() };
    } catch { /* Not a launch URL. */ }
  }
  return { error: typeof row["msg"] === "string" ? row["msg"] : typeof row["message"] === "string" ? row["message"] : typeof row["error"] === "string" ? row["error"] : "গেম চালু করা যায়নি" };
}

/** GamingAPI (apigaming.shop): form-encoded POST /v1/launch with HMAC-SHA256 sig. */
export function isGamingApi(endpoint: string) {
  try {
    const u = new URL(endpoint);
    return u.hostname.replace(/^www\./, "").endsWith("apigaming.shop");
  } catch {
    return false;
  }
}

/** casinoapi.shop: admins often paste the base `/api/public/v1`; the launch route is `/launch`. */
export function normalizeLaunchEndpoint(endpoint: string) {
  try {
    const u = new URL(endpoint);
    if (/\/api\/public\/v1\/?$/.test(u.pathname)) u.pathname = u.pathname.replace(/\/?$/, "/launch");
    return u.toString();
  } catch {
    return endpoint;
  }
}

async function hmacHex(secret: string, message: string) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function gamingApiPayload(input: LaunchInput & { secret: string; currency?: string }, now = Date.now()) {
  const balance = String(Math.round(input.balance * 100) / 100);
  const ts = String(Math.floor(now / 1000));
  const sig = await hmacHex(input.secret, [input.apiKey, input.memberId, input.gameId, balance, ts].join("|"));
  return {
    api_key: input.apiKey,
    user_id: input.memberId,
    game_uid: input.gameId,
    balance,
    currency_code: input.currency || "BDT",
    language: "en",
    return_url: input.returnUrl,
    ts,
    sig,
    json: "1",
  };
}

function gamingApiResult(value: unknown) {
  if (value && typeof value === "object") {
    const row = parseMigrationValue4(value);
    for (const key of ["url", "game_url", "launch_url", "game_launch_url"]) {
      const v = row[key];
      if (typeof v === "string") {
        try {
          const u = new URL(v);
          if (u.protocol === "https:" || u.protocol === "http:") return { url: u.toString() };
        } catch { /* ignore */ }
      }
    }
    if (row["ok"] === false) {
      return { error: typeof row["error"] === "string" ? row["error"] : "গেম চালু করা যায়নি" };
    }
  }
  return providerLaunchResult(value);
}

export async function launchProviderGame(
  input: LaunchInput & { secret?: string; currency?: string },
  request: typeof fetch = fetch,
) {
  if (isGamingApi(input.endpoint)) {
    if (!input.secret) throw new Error("GamingAPI Secret Key সেট করা নেই (Admin → Api Game)");
    const body = new URLSearchParams(await gamingApiPayload({ ...input, secret: input.secret }));
    const response = await request(input.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      redirect: "manual",
    });
    const location = response.headers.get("location");
    if (location && response.status >= 300 && response.status < 400) return new URL(location, input.endpoint).toString();
    const result = gamingApiResult(await response.json().catch(() => null));
    if (!result.url) throw new Error(result.error || "গেম চালু করা যায়নি");
    return result.url;
  }
  const response = await request(normalizeLaunchEndpoint(input.endpoint), {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(providerLaunchPayload(input)),
  });
  const result = providerLaunchResult(await response.json().catch(() => null));
  if (!response.ok || !result.url) throw new Error(result.error || "গেম চালু করা যায়নি");
  return result.url;
}
function parseMigrationValue0(input: unknown): Record<string, unknown> {
  
  if (!migrationScoped0(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue1(input: unknown): Record<string, unknown> {
  
  if (!migrationScoped1(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue2(input: unknown): Record<string, unknown> {
  
  if (!migrationScoped2(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue3(input: unknown): Record<string, unknown> {
  
  if (!migrationScoped3(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue4(input: unknown): Record<string, unknown> {
  
  if (!migrationScoped4(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }

function migrationScoped0(value: unknown): value is Record<string, unknown> { return (migrationRecord(value)); }

function migrationScoped1(value: unknown): value is Record<string, unknown> { return (migrationRecord(value)); }

function migrationScoped2(value: unknown): value is Record<string, unknown> { return (migrationRecord(value)); }

function migrationScoped3(value: unknown): value is Record<string, unknown> { return (migrationRecord(value)); }

function migrationScoped4(value: unknown): value is Record<string, unknown> { return (migrationRecord(value)); }
