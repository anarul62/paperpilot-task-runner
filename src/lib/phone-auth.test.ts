import { describe, expect, it } from "vitest";
import { mobileLoginEmail, mobileLoginNumber, normalizePhone, phoneAuthError } from "./phone-auth";

describe("mobile account authentication", () => {
  it("uses the same password identity for number formats without requiring SMS", () => {
    expect(mobileLoginEmail("01712 345 678")).toBe("mobile-8801712345678@app.local");
    expect(mobileLoginEmail("+8801712345678")).toBe("mobile-8801712345678@app.local");
    expect(mobileLoginEmail("9986345316")).toBe("mobile-9986345316@app.local");
  });

  it("reads only the designated number-login identity, not arbitrary email or metadata", () => {
    expect(mobileLoginNumber("mobile-9986345316@app.local")).toBe("+9986345316");
    expect(mobileLoginNumber("mobile-9986345316@example.com")).toBeNull();
    expect(mobileLoginNumber("member@app.local")).toBeNull();
  });
  it("accepts a Bangladeshi local mobile number and stores it in E.164 format", () => {
    expect(normalizePhone("01712 345 678")).toBe("+8801712345678");
    expect(normalizePhone("8801712345678")).toBe("+8801712345678");
  });

  it("accepts numbers from any country with or without an international prefix", () => {
    expect(normalizePhone("+1 (202) 555-0123")).toBe("+12025550123");
    expect(normalizePhone("919876543210")).toBe("+919876543210");
    expect(normalizePhone("+44 20 7946 0958")).toBe("+442079460958");
    expect(normalizePhone("00971501234567")).toBe("+971501234567");
  });

  it("rejects incomplete or non-numeric numbers", () => {
    expect(normalizePhone("01712")).toBeNull();
    expect(normalizePhone("player001")).toBeNull();
    expect(normalizePhone("+0123456789")).toBeNull();
  });

  it("explains wrong credentials and unavailable phone sign-in without exposing provider details", () => {
    expect(phoneAuthError(new Error("Invalid login credentials"))).toBe("মোবাইল নম্বর বা পাসওয়ার্ড ভুল।");
    expect(phoneAuthError(new Error("Unsupported provider"))).toBe("মোবাইল লগইন ও রেজিস্ট্রেশন এখনো চালু করা হয়নি।");
  });
});
