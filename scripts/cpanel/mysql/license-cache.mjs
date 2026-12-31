/** Node/cPanel only. Persist signed evidence, never an unsigned allow flag or license key. */
import { createHash, randomBytes } from "node:crypto";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

const identity = (o) => createHash("sha256").update(JSON.stringify([o.host, o.licenseKey, o.url, o.publicKey])).digest("hex");

export function createLicenseCache({ directory, verify, clock = Date.now }) {
  // Node promises are safe here; this module must never enter the managed Worker edition.
  const flights = new Map();
  const retryAfter = new Map();
  const filename = (id) => path.join(directory, `${id}.json`);
  const validate = (entry, o, now) => verify(entry.body, entry.status, o.publicKey,
    { domain: o.host, licenseKey: o.licenseKey, nonce: entry.nonce }, now);
  async function read(id, o, now) {
    try {
      const entry = JSON.parse(await readFile(filename(id), "utf8"));
      const payload = validate(entry, o, now);
      return payload ? { entry, payload } : null;
    } catch { return null; }
  }
  async function remove(id) { await unlink(filename(id)).catch(() => {}); }
  async function online(id, o) {
    try {
      const nonce = randomBytes(24).toString("base64url");
      const response = await o.fetcher(o.url, { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ domain: o.host, license_key: o.licenseKey, nonce }), signal: AbortSignal.timeout(8000) });
      if (response.status === 429 || response.status >= 500) {
        const seconds = Number(response.headers.get("retry-after"));
        return { transient: true, delay: Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds * 1000, 300000) : 30000 };
      }
      const entry = { body: await response.json(), status: response.status, nonce };
      const payload = validate(entry, o, clock());
      if (!payload) { await remove(id); return { allowed: false }; }
      // Keep the signed response itself. On restart it is cryptographically rechecked.
      await mkdir(directory, { recursive: true, mode: 0o700 });
      const temp = `${filename(id)}.${randomBytes(8).toString("hex")}.tmp`;
      await writeFile(temp, JSON.stringify(entry), { mode: 0o600 });
      await rename(temp, filename(id));
      return { allowed: entry.status === 200 && payload.response.valid === true };
    } catch { return { transient: true, delay: 30000 }; }
  }
  function refresh(id, o) {
    if (flights.has(id)) return flights.get(id);
    if (flights.size >= 16) return Promise.resolve({ transient: true, delay: 1000 });
    const pending = online(id, o).then((result) => {
      if (retryAfter.size >= 32) retryAfter.clear();
      if (result.transient) retryAfter.set(id, clock() + result.delay);
      else retryAfter.delete(id);
      return result;
    }).finally(() => flights.delete(id));
    flights.set(id, pending);
    return pending;
  }
  return {
    async check(o, force = false) {
      const id = identity(o);
      const now = clock();
      const saved = await read(id, o, now);
      const allowed = saved?.entry.status === 200 && saved.payload.response.valid === true;
      if (!force && saved) {
        // Revalidate early but never extend the Hub's signed expiry.
        const refreshAt = Math.min(saved.payload.issued_at * 1000 + 60000, saved.payload.expires_at * 1000 - 10000);
        if (now >= refreshAt && now >= (retryAfter.get(id) ?? 0)) {
          refresh(id, o).catch(() => {});
        }
        return allowed;
      }
      if (!force && now < (retryAfter.get(id) ?? 0)) return false;
      const result = await refresh(id, o);
      if (!result.transient) return result.allowed === true;
      // Forced activation must obtain a fresh approval. Ordinary requests may only
      // reuse evidence that still validates *after* the failed network call.
      if (force) return false;
      const fallback = await read(id, o, clock());
      return fallback?.entry.status === 200 && fallback.payload.response.valid === true;
    },
  };
}
