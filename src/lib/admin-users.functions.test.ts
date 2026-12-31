import { beforeEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({
  insert: vi.fn().mockResolvedValue({ error: null }),
  assertAdmin: vi.fn(),
  middleware: {},
  row: { id: "test-admin", username: "newadmin", password_hash: "", permissions: ["admin"], active: true },
}));
vi.mock("./migration-access", () => ({ requireMigrationAdmin: state.middleware }));
vi.mock("./lgpay.server", () => ({ assertAdmin: state.assertAdmin }));
vi.mock("./admin-session.server", () => ({ sessionAdminId: () => "", isAdminSession: () => true, isSameOriginRequest: () => true, adminLoginThrottled: () => false, noteFailedAdminLogin: vi.fn(), createAdminSession: (_token: string, id: string) => ({ token: "test-signed-session", csrf: "test-csrf", adminId: id }) }));
function query() {
  return { insert: state.insert, select() { return this; }, eq() { return this; }, maybeSingle: async () => ({ data: state.row, error: null }) };
}
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: query } }));

interface Builder<T> {
  middleware: () => Builder<T>;
  inputValidator: <U>(next: (input: unknown) => U) => Builder<U>;
  handler: (handler: (args: { data: T }) => Promise<unknown>) => (args: { data: unknown }) => Promise<unknown>;
}
function builder<T>(validate: (input: unknown) => T): Builder<T> {
  return {
    middleware: () => builder(validate),
    inputValidator: <U,>(next: (input: unknown) => U) => builder(next),
    handler: (handler: (args: { data: T }) => Promise<unknown>) =>
      async (args: { data: unknown }) => handler({ data: validate(args.data) }),
  };
}
vi.mock("@tanstack/react-start", () => {
  return { createServerFn: () => builder((input: unknown) => input) };
});
import { createAdminUser } from "./admin-users.functions";
import { adminUnlock } from "./admin-auth.functions";
import { hashPassword, verifyPassword } from "./admin-users.server";
const input = { credential: "test-session.test-csrf", username: " NewAdmin ", password: "Example-password-42", permissions: ["admin"] };
beforeEach(() => { state.insert.mockClear(); state.assertAdmin.mockReset(); });
describe("new panel administrators", () => {
  it("opens the panel with an active extra admin’s own password", async () => {
    state.row = { ...state.row, password_hash: await hashPassword(input.password), active: true };
    await expect(adminUnlock({ data: { username: "newadmin", password: input.password } })).resolves.toMatchObject({ ok: true, adminId: "test-admin" });
  });
  it("keeps disabled admins and wrong passwords out of the panel", async () => {
    state.row = { ...state.row, password_hash: await hashPassword(input.password), active: false };
    await expect(adminUnlock({ data: { username: "newadmin", password: input.password } })).resolves.toEqual({ ok: false });
    state.row.active = true;
    await expect(adminUnlock({ data: { username: "newadmin", password: "incorrect-password" } })).resolves.toEqual({ ok: false });
  });
  it("saves an active normalized admin with a verifiable hash and only selected permissions", async () => {
    await createAdminUser({ data: input });
    expect(state.assertAdmin).toHaveBeenCalledWith(input.credential);
    expect(state.insert).toHaveBeenCalledWith({ username: "newadmin", password_hash: expect.any(String), active: true, permissions: ["admin"] });
    const row: unknown = state.insert.mock.calls[0]?.[0];
    if (!row || typeof row !== "object" || !("password_hash" in row) || typeof row.password_hash !== "string") throw new Error("Missing admin hash");
    expect(row.password_hash).not.toBe(input.password);
    expect(await verifyPassword(input.password, row.password_hash)).toBe(true);
    expect(await verifyPassword("incorrect-password", row.password_hash)).toBe(false);
  });
  it("does not insert when the signed panel check rejects the caller", async () => {
    state.assertAdmin.mockImplementation(() => { throw new Error("Unauthorized"); });
    await expect(createAdminUser({ data: input })).rejects.toThrow("Unauthorized");
    expect(state.insert).not.toHaveBeenCalled();
  });
  it("rejects a short administrator password before insertion", async () => {
    await expect(createAdminUser({ data: { ...input, password: "short-pass" } })).rejects.toThrow();
    expect(state.insert).not.toHaveBeenCalled();
  });
  it("reports duplicate usernames instead of claiming successful creation", async () => {
    state.insert.mockResolvedValueOnce({ error: { code: "23505", message: "duplicate" } });
    await expect(createAdminUser({ data: input })).rejects.toThrow("এই username আগে থেকেই আছে");
  });
});
