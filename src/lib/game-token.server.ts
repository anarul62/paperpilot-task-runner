/** HS256 JWT sign/verify using Web Crypto (Worker-safe). */

function b64url(bytes: Uint8Array) {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64urlDecode(input: string) {
  const pad = input.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(pad + "=".repeat((4 - (pad.length % 4)) % 4));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

const enc = new TextEncoder();

async function key(secret: string) {
  return crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

export type GameClaims = {
  id: string;
  mobile: string;
  status: string;
  expire: number;
  [k: string]: unknown;
};

export async function signGameToken(claims: GameClaims, secret: string) {
  const head = b64url(enc.encode(JSON.stringify({ alg: "HS256", typ: "JWT" })));
  const body = b64url(enc.encode(JSON.stringify(claims)));
  const data = `${head}.${body}`;
  const sig = await crypto.subtle.sign("HMAC", await key(secret), enc.encode(data));
  return `${data}.${b64url(new Uint8Array(sig))}`;
}

export async function verifyGameToken(token: string, secret: string, graceSeconds = 0) {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [head, body, sig] = parts;
  if (!head || !body || !sig) return null;
  const ok = await crypto.subtle.verify(
    "HMAC",
    await key(secret),
    b64urlDecode(sig),
    enc.encode(`${head}.${body}`),
  );
  if (!ok) return null;
  try {
    const claims = parseMigrationValue0(JSON.parse(new TextDecoder().decode(b64urlDecode(body))));
    if (typeof claims.expire === "number" && (claims.expire + graceSeconds) * 1000 < Date.now()) return null;
    return claims;
  } catch {
    return null;
  }
}

function parseMigrationValue0(input: unknown): GameClaims {
  
  if (!migrationScoped19(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }

function migrationScoped19(value: unknown): value is GameClaims { return (migrationRecord(value) && typeof value["id"] === "string" && typeof value["mobile"] === "string" && typeof value["status"] === "string" && (typeof value["expire"] === "number" && Number.isFinite(value["expire"]))); }
