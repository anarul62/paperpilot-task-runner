import { describe, expect, it } from "vitest";
import { adminLoginError, ADMIN_ACCOUNT_LOGIN_REQUIRED } from "./admin-login-error";

describe("admin login failures", () => {
  it("asks for site login rather than calling a missing session a wrong password", () => {
    expect(adminLoginError(new Error("Unauthorized: No authorization header provided"))).toBe(ADMIN_ACCOUNT_LOGIN_REQUIRED);
  });
  it("explains missing admin permission without granting access", () => {
    expect(adminLoginError(new Error("Administrator access required"))).toBe("এই অ্যাকাউন্টের অ্যাডমিন অনুমতি নেই। আপনার অনুমোদিত অ্যাডমিন অ্যাকাউন্টে লগইন করুন।");
  });
  it("does not expose private server errors", () => {
    expect(adminLoginError(new Error("private server configuration"))).toBe("এখন লগইন করা যায়নি। সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।");
  });
});