/**
 * Server-only Google Authenticator (TOTP, RFC 6238) verification for the admin panel.
 * The shared secret lives ONLY in the server environment (ADMIN_TOTP_SECRET) — it is
 * never sent to the browser and never stored in the codebase.
 */

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function base32ToBytes(secret: string) {
  const clean = secret.replace(/=+$/, "").replace(/\s+/g, "").toUpperCase();
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const char of clean) {
    const idx = ALPHABET.indexOf(char);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      out.push((value >>> bits) & 0xff);
    }
  }
  return new Uint8Array(out);
}

async function codeForCounter(secret: string, counter: number) {
  const key = await crypto.subtle.importKey(
    "raw",
    base32ToBytes(secret).buffer,
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"],
  );

  const msg = new Uint8Array(8);
  let temp = counter;
  for (let i = 7; i >= 0; i -= 1) {
    msg[i] = temp & 0xff;
    temp = Math.floor(temp / 256);
  }

  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, msg));
  const at = (i: number) => sig[i] ?? 0;
  const offset = at(sig.length - 1) & 0x0f;
  const bin =
    ((at(offset) & 0x7f) << 24) |
    ((at(offset + 1) & 0xff) << 16) |
    ((at(offset + 2) & 0xff) << 8) |
    (at(offset + 3) & 0xff);
  return String(bin % 1_000_000).padStart(6, "0");
}

/** Codes already spent — a captured code can never be replayed. */
const used = new Set<string>();
/** Simple brute-force throttle per runtime instance. */
let attempts: { count: number; until: number } = { count: 0, until: 0 };

export async function verifyTotpServer(input: string) {
  const secret = process.env["ADMIN_TOTP_SECRET"] ?? "";
  if (!secret) return false;

  const now = Date.now();
  if (attempts.until > now && attempts.count >= 8) return false;
  if (attempts.until <= now) attempts = { count: 0, until: now + 60_000 };

  const code = input.replace(/\D/g, "");
  if (code.length !== 6) return false;

  const counter = Math.floor(now / 30000);
  for (const drift of [0, -1]) {
    const step = counter + drift;
    let expected: string;
    try {
      expected = await codeForCounter(secret, step);
    } catch {
      return false;
    }
    if (expected === code) {
      const token = `${step}:${code}`;
      if (used.has(token)) return false; // replay
      used.add(token);
      if (used.size > 500) used.clear();
      return true;
    }
  }

  attempts.count += 1;
  return false;
}
