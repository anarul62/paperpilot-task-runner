import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkDomainLicenseRequest, clearLicenseCache, isLicensedHost, normalizeHost, requiresDomainLicense } from "./license.server";
import { verifyLicenseResponse } from "./license-signature.server";
import { readDomainLicense } from "./license-storage.server";

vi.mock("./license-signature.server", () => ({ LICENSE_PUBLIC_KEY: {}, verifyLicenseResponse: vi.fn() }));
vi.mock("./license-storage.server", () => ({ readDomainLicense: vi.fn(async () => "test-license") }));
const hubDown: typeof fetch = async () => { throw new Error("offline"); };

describe("domain license lock", () => {
  beforeEach(() => { vi.stubEnv("LICENSE_KEY", ""); clearLicenseCache(); vi.resetAllMocks(); vi.mocked(readDomainLicense).mockResolvedValue("test-license"); });
  afterEach(() => { vi.unstubAllEnvs(); });
  it("uses the activated domain key rather than an old environment key after reload", async () => {
    const expectedKey = "new-domain-key";
    vi.stubEnv("LICENSE_KEY", "old-environment-key");
    vi.mocked(readDomainLicense).mockResolvedValue("new-domain-key");
    const hub: typeof fetch = async (_url, init) => {
      if (typeof init?.body !== "string") throw new Error("Expected JSON");
      expect(JSON.parse(init.body)).toMatchObject({ license_key: expectedKey });
      return Response.json({ valid: true });
    };
    await isLicensedHost("licensed.example", hub);
    expect(verifyLicenseResponse).toHaveBeenCalledWith({ valid: true }, 200, {},
      expect.objectContaining({ licenseKey: "new-domain-key" }), expect.any(Number));
  });
  it("verifies an environment key when private storage is unavailable; never grants unsigned access", async () => {
    const expectedKey = "environment-maintenance-key";
    vi.stubEnv("LICENSE_KEY", "environment-maintenance-key");
    vi.mocked(readDomainLicense).mockRejectedValue(new Error("storage unavailable"));
    vi.mocked(verifyLicenseResponse).mockReturnValue(null);
    const hub: typeof fetch = async (_url, init) => {
      if (typeof init?.body !== "string") throw new Error("Expected JSON");
      expect(JSON.parse(init.body)).toMatchObject({ license_key: expectedKey });
      return Response.json({ valid: true });
    };
    expect(await isLicensedHost("licensed.example", hub)).toBe(false);
    expect(verifyLicenseResponse).toHaveBeenCalled();
  });
  it("requires a verified response bound to the current request", async () => {
    vi.mocked(verifyLicenseResponse).mockReturnValue({
      context: "LicenseVault.response.v1", key_id: "test", http_status: 200,
      issued_at: 1, expires_at: 2, response: { valid: true },
      request: { license_key_hash: "test", domain: "raxclub1.world", nonce: "test" },
    });
    const nonces: string[] = [];
    const hub: typeof fetch = async (_url, init) => {
      if (typeof init?.body !== "string") throw new Error("Expected JSON request");
      const body = JSON.parse(init.body);
      expect(body.domain).toBe("raxclub1.world");
      expect(body.nonce).toMatch(/^[A-Za-z0-9_-]{32}$/);
      nonces.push(body.nonce);
      return Response.json({ valid: true });
    };
    expect(await isLicensedHost("raxclub1.world", hub)).toBe(true);
    expect(await isLicensedHost("raxclub1.world", hub)).toBe(true);
    expect(nonces[0]).not.toBe(nonces[1]);
    expect(verifyLicenseResponse).toHaveBeenCalledWith({ valid: true }, 200, {},
      expect.objectContaining({ domain: "raxclub1.world", nonce: nonces[0] }), expect.any(Number));
  });
  it("blocks unsigned approval and unavailable hubs", async () => {
    vi.mocked(verifyLicenseResponse).mockReturnValue(null);
    expect(await isLicensedHost("copy.example", async () => Response.json({ valid: true }))).toBe(false);
    expect(await isLicensedHost("copy.example", hubDown)).toBe(false);
  });
  it("blocks when no server license has been activated", async () => {
    vi.mocked(readDomainLicense).mockResolvedValue(null);
    const hub = vi.fn(hubDown);
    expect(await isLicensedHost("copy.example", hub)).toBe(false);
    expect(hub).not.toHaveBeenCalled();
  });
  it("fails closed when private storage cannot be read", async () => {
    vi.mocked(readDomainLicense).mockRejectedValue(new Error("offline"));
    expect(await isLicensedHost("copy.example", hubDown)).toBe(false);
  });
  it("returns the original warning with 403 for blocked app operations", async () => {
    vi.mocked(verifyLicenseResponse).mockReturnValue(null);
    const response = await checkDomainLicenseRequest(new Request("https://copy.example/_serverFn/action"),
      async () => Response.json({ valid: true }));
    expect(response?.status).toBe(403);
    expect(response?.headers.get("cache-control")).toBe("no-store");
    expect(await response?.text()).toContain("Unlicensed Domain");
  });
  it("never calls the license hub for managed email or provider callbacks", async () => {
    const hub = vi.fn(hubDown);
    for (const path of ["/lovable/email/events", "/api/public/astropay/notify", "/Callback.php", "/Callback"]) {
      expect(await checkDomainLicenseRequest(new Request(`https://copy.example${path}`), hub)).toBeNull();
    }
    expect(hub).not.toHaveBeenCalled();
  });
  it("does not call the hub for local development", async () => {
    expect(await isLicensedHost("localhost:8080", hubDown)).toBe(true);
    expect(verifyLicenseResponse).not.toHaveBeenCalled();
  });
  it("normalizes domains and IPv6", () => {
    expect(normalizeHost("RAXCLUB1.WORLD:443")).toBe("raxclub1.world");
    expect(normalizeHost("[::1]:8080")).toBe("::1");
  });
  it("guards app pages and operations without interrupting externally verified callbacks", () => {
    for (const path of ["/", "/admin", "/_serverFn/operation", "/deposit"]) expect(requiresDomainLicense(path)).toBe(true);
    for (const path of ["/lovable/email/events", "/api/public/astropay/notify", "/Callback.php", "/Callback"]) expect(requiresDomainLicense(path)).toBe(false);
  });
});
