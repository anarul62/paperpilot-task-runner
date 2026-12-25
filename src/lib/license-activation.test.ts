import { beforeEach, describe, expect, it, vi } from "vitest";
import { activateDomainLicense } from "./license-activation.server";
import { verifyDomainLicenseKey } from "./license.server";
import { saveDomainLicense } from "./license-storage.server";

vi.mock("./license.server", async (original) => ({
  ...await original<typeof import("./license.server")>(), verifyDomainLicenseKey: vi.fn(),
}));
vi.mock("./license-storage.server", () => ({ saveDomainLicense: vi.fn() }));

function request(body: unknown, origin = "https://licensed.example") {
  return new Request("https://licensed.example/api/license/activate", {
    method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body),
  });
}

describe("license card activation", () => {
  beforeEach(() => { vi.resetAllMocks(); });
  it("stores only a Hub-approved key against the request host, without echoing it", async () => {
    vi.mocked(verifyDomainLicenseKey).mockResolvedValue(true);
    const response = await activateDomainLicense(request({ licenseKey: " owner-test-key " }));
    expect(response.status).toBe(200);
    expect(verifyDomainLicenseKey).toHaveBeenCalledWith("licensed.example", "owner-test-key");
    expect(saveDomainLicense).toHaveBeenCalledWith("licensed.example", "owner-test-key");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.text()).not.toContain("owner-test-key");
  });
  it("never persists an invalid, unsigned, expired or wrong-domain approval", async () => {
    vi.mocked(verifyDomainLicenseKey).mockResolvedValue(false);
    expect((await activateDomainLicense(request({ licenseKey: "invalid-test-key" }))).status).toBe(403);
    expect(saveDomainLicense).not.toHaveBeenCalled();
  });
  it("refuses another website's submission before checking the key", async () => {
    expect((await activateDomainLicense(request({ licenseKey: "test" }, "https://attacker.example"))).status).toBe(403);
    expect(verifyDomainLicenseKey).not.toHaveBeenCalled();
    expect(saveDomainLicense).not.toHaveBeenCalled();
  });
  it("rejects missing, oversized keys and client-selected domain overrides", async () => {
    for (const body of [{ licenseKey: "" }, { licenseKey: "x".repeat(257) }, { licenseKey: "test", domain: "other.example" }]) {
      expect((await activateDomainLicense(request(body))).status).toBe(400);
    }
    expect(verifyDomainLicenseKey).not.toHaveBeenCalled();
  });
  it("does not claim activation succeeded if persistence fails", async () => {
    vi.mocked(verifyDomainLicenseKey).mockResolvedValue(true);
    vi.mocked(saveDomainLicense).mockRejectedValue(new Error("unavailable"));
    const response = await activateDomainLicense(request({ licenseKey: "private-test-key" }));
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("private-test-key");
  });
  it("rejects malformed JSON and non-POST requests", async () => {
    const malformed = request({});
    expect((await activateDomainLicense(new Request(malformed, { method: "POST", body: "{" }))).status).toBe(400);
    expect((await activateDomainLicense(new Request("https://licensed.example/api/license/activate"))).status).toBe(405);
    expect(saveDomainLicense).not.toHaveBeenCalled();
  });
});