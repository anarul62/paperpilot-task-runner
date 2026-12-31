import { createHash, createPublicKey, generateKeyPairSync, sign } from "node:crypto";
import { describe, expect, it } from "vitest";
import { LICENSE_PUBLIC_KEY, verifyLicenseResponse } from "./license-signature.server";

function fixture(changes: Record<string, unknown> = {}) {
  const pair = generateKeyPairSync("ed25519");
  const key = { ...pair.publicKey.export({ format: "jwk" }), kid: "test-key" };
  const now = Date.now();
  const expected = { licenseKey: "test-license", domain: "licensed.example", nonce: "test-nonce" };
  const body = { valid: true, status: "active", features: { games: true, payments: true } };
  const payload = {
    context: "LicenseVault.response.v1", key_id: key.kid, http_status: 200,
    issued_at: Math.floor(now / 1000), expires_at: Math.floor(now / 1000) + 300,
    response: body,
    request: { license_key_hash: createHash("sha256").update(expected.licenseKey).digest("base64url"),
      domain: expected.domain, nonce: expected.nonce }, ...changes,
  };
  const bytes = Buffer.from(JSON.stringify(payload));
  const response = { ...body, digital_signature: { algorithm: "Ed25519", key_id: key.kid,
    payload: bytes.toString("base64url"), signature: sign(null, bytes, pair.privateKey).toString("base64url") } };
  return { key, response, expected, now };
}

describe("License Hub cryptographic response protocol", () => {
  it("pins the owner's migrated Hub public identity as a usable Ed25519 key", () => {
    expect(LICENSE_PUBLIC_KEY.kid).toBe("jf7Mln_2DOOmyUFs_8m3h4hi");
    expect(LICENSE_PUBLIC_KEY.x).toBe("J7Ne6mSmC7kJwaG4AHpq3HuhvhL0zMlnmzv29jjxtTA");
    expect(createPublicKey({ key: LICENSE_PUBLIC_KEY, format: "jwk" }).asymmetricKeyType).toBe("ed25519");
  });
  it("accepts a real Ed25519 signature including unchanged feature fields", () => {
    const f = fixture();
    expect(verifyLicenseResponse(f.response, 200, f.key, f.expected, f.now)?.response["features"])
      .toEqual({ games: true, payments: true });
  });
  it("rejects unsigned responses", () => {
    const f = fixture();
    expect(verifyLicenseResponse({ valid: true }, 200, f.key, f.expected, f.now)).toBeNull();
  });
  it("rejects tampered response fields and signatures", () => {
    const f = fixture();
    expect(verifyLicenseResponse({ ...f.response, valid: false }, 200, f.key, f.expected, f.now)).toBeNull();
    expect(verifyLicenseResponse({ ...f.response, digital_signature: { ...f.response.digital_signature, signature: "AAAA" } }, 200, f.key, f.expected, f.now)).toBeNull();
  });
  it("rejects replay on another domain, nonce or license", () => {
    const f = fixture();
    for (const change of [{ domain: "copy.example" }, { nonce: "other-nonce" }, { licenseKey: "other-license" }]) {
      expect(verifyLicenseResponse(f.response, 200, f.key, { ...f.expected, ...change }, f.now)).toBeNull();
    }
  });
  it("rejects a different HTTP status and key identity", () => {
    const f = fixture();
    expect(verifyLicenseResponse(f.response, 403, f.key, f.expected, f.now)).toBeNull();
    expect(verifyLicenseResponse(f.response, 200, { ...f.key, kid: "other-key" }, f.expected, f.now)).toBeNull();
  });
  it("rejects expired, future-issued and wrong-context signed payloads", () => {
    for (const changes of [{ expires_at: 1 }, { issued_at: Math.floor(Date.now() / 1000) + 60 }, { context: "other-protocol" }]) {
      const f = fixture(changes);
      expect(verifyLicenseResponse(f.response, 200, f.key, f.expected, f.now)).toBeNull();
    }
  });
  it("rejects private keys and malformed signed payloads", () => {
    const f = fixture();
    expect(verifyLicenseResponse(f.response, 200, { ...f.key, d: "private" }, f.expected, f.now)).toBeNull();
    const malformed = fixture({ request: null });
    expect(verifyLicenseResponse(malformed.response, 200, malformed.key, malformed.expected, malformed.now)).toBeNull();
  });
});
