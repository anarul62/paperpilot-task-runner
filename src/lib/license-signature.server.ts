import { createHash, createPublicKey, verify } from "node:crypto";
import { z } from "zod";

const publicKeySchema = z.object({
  kty: z.literal("OKP"), crv: z.literal("Ed25519"),
  x: z.string().regex(/^[A-Za-z0-9_-]{43}$/), kid: z.string().min(1),
  d: z.never().optional(),
});
const signatureSchema = z.object({
  algorithm: z.literal("Ed25519"), key_id: z.string(),
  payload: z.string().regex(/^[A-Za-z0-9_-]+$/),
  signature: z.string().regex(/^[A-Za-z0-9_-]+$/),
});
const payloadSchema = z.object({
  context: z.literal("LicenseVault.response.v1"), key_id: z.string(),
  http_status: z.number().int(), issued_at: z.number().int(), expires_at: z.number().int(),
  response: z.record(z.string(), z.unknown()),
  request: z.object({ license_key_hash: z.string(), domain: z.string(), nonce: z.string() }),
});

/** Pinned to the public verification key published by the owner's License Hub. */
export const LICENSE_PUBLIC_KEY = {
  kty: "OKP", crv: "Ed25519", kid: "kt-IC80oIqmhNIFQYtL3opvS",
  x: "a8RAgv_ojPsyZz8f3ZJlGYf1djVz7xaMgEiaJta2EBw",
};

export function canonicalLicenseValue(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalLicenseValue).join(",")}]`;
  if (value !== null && typeof value === "object") {
    return `{${Object.entries(value).toSorted(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
      .map(([key, item]) => `${JSON.stringify(key)}:${canonicalLicenseValue(item)}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

export function verifyLicenseResponse(
  response: unknown, httpStatus: number, publicKey: unknown,
  expected: { licenseKey: string; domain: string; nonce: string },
  now: number = Date.now(),
) {
  try {
    const key = publicKeySchema.parse(publicKey);
    const { digital_signature, ...body } = z.record(z.string(), z.unknown()).parse(response);
    const signature = signatureSchema.parse(digital_signature);
    if (signature.key_id !== key.kid) return null;
    const bytes = Buffer.from(signature.payload, "base64url");
    if (!verify(null, bytes, createPublicKey({ key: { kty: key.kty, crv: key.crv, x: key.x }, format: "jwk" }), Buffer.from(signature.signature, "base64url"))) return null;
    const payload = payloadSchema.parse(JSON.parse(bytes.toString("utf8")));
    const seconds = Math.floor(now / 1000);
    if (payload.key_id !== key.kid || payload.http_status !== httpStatus ||
      payload.issued_at > seconds + 30 || payload.expires_at <= seconds ||
      payload.expires_at <= payload.issued_at ||
      canonicalLicenseValue(payload.response) !== canonicalLicenseValue(body) ||
      payload.request.domain !== expected.domain || payload.request.nonce !== expected.nonce ||
      payload.request.license_key_hash !== createHash("sha256").update(expected.licenseKey).digest("base64url")) return null;
    return payload;
  } catch {
    return null;
  }
}
