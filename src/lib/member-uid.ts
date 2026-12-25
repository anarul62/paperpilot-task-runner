const MIN_MEMBER_UID = 1_000_000;
const MEMBER_UID_RANGE = 9_000_000;

/** A member UID is a plain number of 5 to 9 digits; the database enforces the same rule. */
export const MEMBER_UID_PATTERN = /^\d{5,9}$/;
export function isMemberUid(value: string): boolean {
  return MEMBER_UID_PATTERN.test(value);
}

/** Numeric member IDs start at seven digits and may grow beyond them. */
export function memberUidFromSequence(value: number): string {
  if (!Number.isSafeInteger(value) || value < MIN_MEMBER_UID || value > 999_999_999) {
    throw new RangeError("Member UID must be an integer of seven to nine digits.");
  }
  return String(value).padStart(7, "0");
}

/** Legacy administrator tools use a numeric seven-digit value too. */
export function randomMemberUid(randomValue: number): string {
  const normalized = Number.isFinite(randomValue) ? Math.abs(Math.trunc(randomValue)) : 0;
  return memberUidFromSequence(MIN_MEMBER_UID + (normalized % MEMBER_UID_RANGE));
}
