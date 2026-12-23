import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ getSession: vi.fn(), unlock: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { getSession: mocks.getSession } } }));
vi.mock("./admin-auth.functions", () => ({ adminUnlock: mocks.unlock, adminSignOut: vi.fn() }));
import { adminLogin } from "./admin-data";
import { ADMIN_ACCOUNT_LOGIN_REQUIRED } from "./admin-login-error";
describe("admin panel access", () => {
  beforeEach(() => { vi.clearAllMocks(); });
  it("never submits a password without an account session", async () => {
    mocks.getSession.mockResolvedValue({ data: { session: null }, error: null });
    expect(await adminLogin("test-password")).toEqual({ ok: false, error: ADMIN_ACCOUNT_LOGIN_REQUIRED, locked: false });
    expect(mocks.unlock).not.toHaveBeenCalled();
  });
  it("keeps server permission checks for signed-in members", async () => {
    mocks.getSession.mockResolvedValue({ data: { session: {} }, error: null });
    mocks.unlock.mockRejectedValue(new Error("Administrator access required"));
    const result = await adminLogin("test-password");
    expect(result.ok).toBe(false);
    expect(mocks.unlock).toHaveBeenCalledWith({ data: { password: "test-password" } });
  });
  it("accepts only a server-issued admin session", async () => {
    mocks.getSession.mockResolvedValue({ data: { session: {} }, error: null });
    mocks.unlock.mockResolvedValue({ ok: true, token: "test-token", csrf: "test-csrf" });
    expect(await adminLogin("test-password")).toEqual({ ok: true, locked: false });
  });
});
