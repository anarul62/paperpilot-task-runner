import { beforeAll, describe, expect, it } from "vitest";
import { panelSessionIdentity } from "./admin-access.server";
import { createAdminSession, dropAdminSession } from "./admin-session.server";

describe("password-only panel session authority", () => {
  beforeAll(() => { process.env["ADMIN_SESSION_SECRET"] = "test-only-session-secret-0123456789abcdef"; });
  it("accepts a signed master session without a member identity", () => {
    const { token, csrf } = createAdminSession("");
    expect(panelSessionIdentity({ password: `${token}.${csrf}` })).toBe("");
    expect(panelSessionIdentity({ credential: `${token}.${csrf}` })).toBe("");
  });
  it("rejects raw passwords, browser role flags and missing CSRF", () => {
    const { token } = createAdminSession("");
    expect(panelSessionIdentity({ password: "test-master-password", role: "admin" })).toBeNull();
    expect(panelSessionIdentity({ password: `${token}.` })).toBeNull();
    expect(panelSessionIdentity(null)).toBeNull();
  });
  it("rejects tampered and logged-out sessions", () => {
    const { token, csrf } = createAdminSession("");
    expect(panelSessionIdentity({ password: `${token}.wrong` })).toBeNull();
    dropAdminSession(token);
    expect(panelSessionIdentity({ password: `${token}.${csrf}` })).toBeNull();
  });
  it("preserves an additional administrator's session identity", () => {
    const id = "11111111-2222-3333-4444-555555555555";
    const { token, csrf } = createAdminSession("", id);
    expect(panelSessionIdentity({ credential: `${token}.${csrf}` })).toBe(id);
  });
});