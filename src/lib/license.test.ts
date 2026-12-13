import { beforeEach, describe, expect, it } from "vitest";
import { clearLicenseCache, isLicensedHost, normalizeHost } from "./license.server";

function hubReply(status: number, body: unknown): typeof fetch {
  return async () => new Response(JSON.stringify(body), { status });
}
const hubDown = (async () => {
  throw new Error("offline");
}) as typeof fetch;

describe("domain license lock", () => {
  beforeEach(() => clearLicenseCache());

  it("allows a domain the License Hub approves", async () => {
    expect(await isLicensedHost("raxclub1.world", hubReply(200, { valid: true }))).toBe(true);
  });

  it("blocks a domain the License Hub rejects", async () => {
    expect(
      await isLicensedHost("stolen-copy.com", hubReply(403, { valid: false, status: "unauthorized_domain" })),
    ).toBe(false);
  });

  it("blocks an unknown domain when the hub is unreachable", async () => {
    expect(await isLicensedHost("never-seen.com", hubDown)).toBe(false);
  });

  it("keeps a recently verified domain running when the hub goes down", async () => {
    const t = Date.now();
    await isLicensedHost("raxclub1.world", hubReply(200, { valid: true }), t);
    expect(await isLicensedHost("raxclub1.world", hubDown, t + 60 * 60 * 1000)).toBe(true);
  });

  it("does not call the hub for localhost", async () => {
    expect(await isLicensedHost("localhost:8080", hubDown)).toBe(true);
  });
  it("normalizes hostnames with ports without changing the licensed domain", () => {
    expect(normalizeHost("RAXCLUB1.WORLD:443")).toBe("raxclub1.world");
    expect(normalizeHost("[::1]:8080")).toBe("::1");
  });
});
