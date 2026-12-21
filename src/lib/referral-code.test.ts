import { describe, expect, it } from "vitest";
import { matchesReferralCode, refCodeOf } from "./referral-code";

describe("ZIP referral codes", () => {
  it("keeps the original deterministic code format", () => {
    expect(refCodeOf("member-123")).toBe("REF-GBSS4Z");
  });

  it("accepts a member UID or generated referral code without case sensitivity", () => {
    expect(matchesReferralCode("member-123", "MEMBER-123")).toBe(true);
    expect(matchesReferralCode("member-123", "ref-gbss4z")).toBe(true);
  });

  it("does not treat an empty optional code or another code as a match", () => {
    expect(matchesReferralCode("member-123", "  ")).toBe(false);
    expect(matchesReferralCode("member-123", "REF-OTHER")).toBe(false);
  });
});
