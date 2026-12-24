import { describe, expect, it } from "vitest";
import { isMemberUid, memberUidFromSequence, randomMemberUid } from "./member-uid";

describe("member UID", () => {
  it("formats registration sequence values as numeric IDs of at least seven digits", () => {
    expect(memberUidFromSequence(1_000_000)).toBe("1000000");
    expect(memberUidFromSequence(1_000_001)).toBe("1000001");
    expect(memberUidFromSequence(12_345_678)).toBe("12345678");
  });

  it("rejects sequence values below the seven-digit starting point", () => {
    expect(() => memberUidFromSequence(999_999)).toThrow(RangeError);
  });

  it("accepts only 5 to 9 digit numbers as a member UID, never a long letter-and-dash ID", () => {
    expect(isMemberUid("1000059")).toBe(true);
    expect(isMemberUid("12345")).toBe(true);
    expect(isMemberUid("123456789")).toBe(true);
    expect(isMemberUid("1234")).toBe(false);
    expect(isMemberUid("1234567890")).toBe(false);
    expect(isMemberUid("5632cdc1-d355-4d21-b95c-938237310668")).toBe(false);
  });

  it("keeps legacy generated UIDs within the seven-digit numeric range", () => {
    expect(randomMemberUid(0)).toBe("1000000");
    expect(randomMemberUid(8_999_999)).toBe("9999999");
    expect(randomMemberUid(9_000_000)).toBe("1000000");
  });
});
