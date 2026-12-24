import { describe, expect, it } from "vitest";
import { memberUidFromSequence, randomMemberUid } from "./member-uid";

describe("member UID", () => {
  it("formats registration sequence values as numeric IDs of at least seven digits", () => {
    expect(memberUidFromSequence(1_000_000)).toBe("1000000");
    expect(memberUidFromSequence(1_000_001)).toBe("1000001");
    expect(memberUidFromSequence(12_345_678)).toBe("12345678");
  });

  it("rejects sequence values below the seven-digit starting point", () => {
    expect(() => memberUidFromSequence(999_999)).toThrow(RangeError);
  });

  it("keeps legacy generated UIDs within the seven-digit numeric range", () => {
    expect(randomMemberUid(0)).toBe("1000000");
    expect(randomMemberUid(8_999_999)).toBe("9999999");
    expect(randomMemberUid(9_000_000)).toBe("1000000");
  });
});
