import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createLicenseCache } from "../../scripts/cpanel/mysql/license-cache.mjs";
import { verifyLicenseResponse } from "../lib/license-signature.server";

describe("cPanel signed license evidence", () => {
  let directory: string;
  let now: number;
  let calls: number;
  let mode: "valid" | "revoked" | "429" | "offline" | "unsigned";
  const pair = generateKeyPairSync("ed25519");
  const publicKey = { ...pair.publicKey.export({ format: "jwk" }), kid: "test-only" };
  const fetcher: typeof fetch = async (_input, init) => {
    calls += 1;
    if (mode === "offline") throw new Error("test outage");
    if (mode === "429") return new Response("", { status: 429, headers: { "retry-after": "30" } });
    if (mode === "unsigned") return Response.json({ valid: true });
    if (typeof init?.body !== "string") throw new Error("Missing body");
    const request: unknown = JSON.parse(init.body);
    if (!request || typeof request !== "object" || !("domain" in request) || !("nonce" in request) || !("license_key" in request) || typeof request.license_key !== "string") throw new Error("Invalid request");
    const body = { valid: mode === "valid", status: mode === "valid" ? "active" : "revoked" };
    const seconds = Math.floor(now / 1000);
    const payload = { context: "LicenseVault.response.v1", key_id: publicKey.kid, http_status: 200,
      issued_at: seconds, expires_at: seconds + 300, response: body,
      request: { domain: request.domain, nonce: request.nonce, license_key_hash: createHash("sha256").update(request.license_key).digest("base64url") } };
    const bytes = Buffer.from(JSON.stringify(payload));
    return Response.json({ ...body, digital_signature: { algorithm: "Ed25519", key_id: publicKey.kid,
      payload: bytes.toString("base64url"), signature: sign(null, bytes, pair.privateKey).toString("base64url") } });
  };
  const options = () => ({ host: "shop.test", licenseKey: "test-only", url: "https://hub.test/verify", publicKey, fetcher });
  const cache = () => createLicenseCache({ directory, verify: verifyLicenseResponse, clock: () => now });
  beforeEach(async () => { directory = await mkdtemp(path.join(tmpdir(), "license-evidence-")); now = 1800000000000; calls = 0; mode = "valid"; });
  afterEach(async () => { await rm(directory, { recursive: true, force: true }); });
  it("serves repeated page requests without repeated Hub calls", async () => {
    const c = cache(); expect(await c.check(options())).toBe(true);
    for (let i = 0; i < 10; i += 1) expect(await c.check(options())).toBe(true);
    expect(calls).toBe(1);
  });
  it("rechecks persisted signatures after a process restart without contacting the Hub", async () => {
    expect(await cache().check(options())).toBe(true); mode = "offline";
    expect(await cache().check(options())).toBe(true); expect(calls).toBe(1);
  });
  it("opens pages without waiting for a stalled background renewal", async () => {
    const c = cache(); expect(await c.check(options())).toBe(true); now += 61000;
    let release: (() => void) | undefined;
    let started = false;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const delayed: typeof fetch = async (input, init) => {
      started = true;
      await gate;
      return fetcher(input, init);
    };
    expect(await c.check({ ...options(), fetcher: delayed })).toBe(true);
    expect(started).toBe(true);
    const finished = c.check({ ...options(), fetcher: delayed }, true);
    if (!release) throw new Error("Missing renewal release");
    release();
    expect(await finished).toBe(true);
  });
  it("continues only within signed expiry during a rate limit", async () => {
    const c = cache(); expect(await c.check(options())).toBe(true); now += 61000; mode = "429";
    expect(await c.check(options())).toBe(true);
    expect(await c.check(options(), true)).toBe(false);
    now += 300000; expect(await c.check(options())).toBe(false);
  });
  it("never accepts expired evidence during an outage", async () => {
    const c = cache(); expect(await c.check(options())).toBe(true); now += 300000; mode = "offline";
    expect(await c.check(options())).toBe(false);
  });
  it("blocks after a signed revocation replaces approval", async () => {
    const c = cache(); expect(await c.check(options())).toBe(true); mode = "revoked";
    expect(await c.check(options(), true)).toBe(false); expect(await c.check(options())).toBe(false);
  });
  it("cannot reuse evidence for a changed domain, key or Hub", async () => {
    const c = cache(); expect(await c.check(options())).toBe(true); mode = "offline";
    expect(await c.check({ ...options(), host: "copy.test" })).toBe(false);
    expect(await c.check({ ...options(), licenseKey: "other-key" })).toBe(false);
    expect(await c.check({ ...options(), url: "https://other.test/verify" })).toBe(false);
    expect(await c.check({ ...options(), publicKey: { ...publicKey, kid: "other" } })).toBe(false);
  });
  it("rejects tampered stored evidence and unsigned Hub approval", async () => {
    expect(await cache().check(options())).toBe(true);
    const [file] = await readdir(directory); if (!file) throw new Error("Missing evidence");
    await writeFile(path.join(directory, file), JSON.stringify({ body: { valid: true }, status: 200, nonce: "forged" }));
    mode = "unsigned"; expect(await cache().check(options())).toBe(false);
  });
  it("coalesces simultaneous Node requests to one signed verification", async () => {
    const c = cache(); expect((await Promise.all(Array.from({ length: 10 }, () => c.check(options())))).every(Boolean)).toBe(true);
    expect(calls).toBe(1);
  });
});
