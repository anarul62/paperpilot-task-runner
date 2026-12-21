import { describe, expect, it } from "vitest";
import { normalizePhone, phoneAuthError } from "./phone-auth";

describe("mobile account authentication", () => {
  it("accepts a Bangladeshi local mobile number and stores it in E.164 format", () => {
    expect(normalizePhone("01712 345 678")).toBe("+8801712345678");
    expect(normalizePhone("8801712345678")).toBe("+8801712345678");
  });

  it("accepts international E.164 numbers and rejects incomplete numbers", () => {
    expect(normalizePhone("+1 (202) 555-0123")).toBe("+12025550123");
    expect(normalizePhone("01712")).toBeNull();
    expect(normalizePhone("player001")).toBeNull();
  });

  it("explains wrong credentials and unavailable phone sign-in without exposing provider details", () => {
    expect(phoneAuthError(new Error("Invalid login credentials"))).toBe("মোবাইল নম্বর বা পাসওয়ার্ড ভুল।");
    expect(phoneAuthError(new Error("Unsupported provider"))).toBe("মোবাইল লগইন ও রেজিস্ট্রেশন এখনো চালু করা হয়নি।");
  });
});
