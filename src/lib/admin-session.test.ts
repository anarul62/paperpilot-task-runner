import { beforeAll, describe, expect, it } from "vitest";
import {
  createAdminSession,
  isAdminSession,
  isAdminSessionWithCsrf,
  sessionAdminId,
} from "./admin-session.server";

describe("admin panel session", () => {
  beforeAll(() => {
    process.env["ADMIN_SESSION_SECRET"] = "test-only-session-secret-0123456789abcdef";
  });

  it("accepts the session issued after a correct admin password", () => {
    const { token, csrf } = createAdminSession("");
    expect(isAdminSession(token)).toBe(true);
    expect(isAdminSessionWithCsrf(token, csrf)).toBe(true);
    expect(sessionAdminId(token)).toBe("");
  });

  it("rejects a tampered or empty session", () => {
    const { token, csrf } = createAdminSession("");
    const forged = `${token.slice(0, -1)}${token.endsWith("0") ? "1" : "0"}`;
    expect(isAdminSession(forged)).toBe(false);
    expect(isAdminSessionWithCsrf(forged, csrf)).toBe(false);
    expect(isAdminSessionWithCsrf(token, "wrong")).toBe(false);
    expect(isAdminSession("")).toBe(false);
  });
});
