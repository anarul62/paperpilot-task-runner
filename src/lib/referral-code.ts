function part(value: number, length: number) {
  return value.toString(36).toUpperCase().padStart(length, "0").slice(-length);
}

/** Keeps the supplied ZIP's deterministic referral links working. */
export function refCodeOf(uid: string) {
  let h1 = 2166136261;
  let h2 = 5381;
  for (let i = 0; i < uid.length; i += 1) {
    const code = uid.charCodeAt(i);
    h1 = ((h1 ^ code) * 16777619) >>> 0;
    h2 = ((h2 * 33 + code) ^ (h2 >>> 5)) >>> 0;
  }
  return `REF-${part(h1, 4)}${part(h2, 2)}`;
}

export function matchesReferralCode(uid: string, candidate: string) {
  const ref = candidate.trim();
  if (!ref) return false;
  return uid.toLowerCase() === ref.toLowerCase() || refCodeOf(uid) === ref.toUpperCase();
}
