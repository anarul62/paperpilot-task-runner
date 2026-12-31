export function createLicenseCache(options: {
  directory: string;
  clock?: () => number;
  verify: (body: unknown, status: number, key: unknown, expected: { domain: string; licenseKey: string; nonce: string }, now: number) => { issued_at: number; expires_at: number; response: Record<string, unknown> } | null;
}): { check(options: { host: string; licenseKey: string; url: string; publicKey: unknown; fetcher: typeof fetch }, force?: boolean): Promise<boolean> };
