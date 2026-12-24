import { MEMBER_UID_PATTERN } from "./member-uid";
import { rejectLegacyCredentials, requireMigrationAdmin, requireMigrationUser } from "./migration-access";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const syncAccount = createServerFn({ method: "POST" })
  .middleware([rejectLegacyCredentials])
  .inputValidator((d: unknown) =>
    z
      .object({
        phone: z.string().min(1).max(40),
        uid: z.string().max(40).optional(),
        nickname: z.string().max(60).optional(),
        wallet: z.string().max(40).optional(),
        balance: z.number().min(0).max(100000000).optional(),
        demo: z.boolean().optional(),
        testAccount: z.boolean().optional(),
        password: z.string().max(80).optional(),
        joined: z.string().max(20).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { upsertAccount } = await import("./accounts.server");
    const { testAccount, ...rest } = data;
    return upsertAccount({
      ...rest,
      ...(testAccount !== undefined ? { test_account: testAccount } : {}),
    });
  });

export const listAppAccounts = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => z.object({ password: z.string() }).parse(d))
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { listAccountRows } = await import("./accounts.server");
    assertAdmin(data.password);
    return listAccountRows();
  });

export const deleteAppAccount = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z.object({ password: z.string(), phone: z.string().min(1).max(40) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { removeAccount } = await import("./accounts.server");
    assertAdmin(data.password);
    return removeAccount(data.phone);
  });

export const patchAppAccount = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({
        password: z.string(),
        phone: z.string().min(1).max(40),
        balance: z.number().min(0).max(100000000).optional(),
        demo: z.boolean().optional(),
        testAccount: z.boolean().optional(),
        manualBlocked: z.boolean().optional(),
        withdrawalBlocked: z.boolean().optional(),
        withdrawalBlockMessage: z.string().max(500).optional(),
        cashoutCharge: z.number().min(0).max(100000000).nullable().optional(),
        newPassword: z.string().max(80).optional(),
        newUid: z.string().regex(MEMBER_UID_PATTERN).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { patchAccount } = await import("./accounts.server");
    assertAdmin(data.password);
    return patchAccount(data.phone, {
      balance: data.balance,
      demo: data.demo,
      test_account: data.testAccount,
      manual_deposit_blocked: data.manualBlocked,
      withdrawal_blocked: data.withdrawalBlocked,
      withdrawal_block_message: data.withdrawalBlockMessage,
      cashout_charge: data.cashoutCharge,
      password: data.newPassword,
      uid: data.newUid,
    });
  });

export const loginAppAccount = createServerFn({ method: "POST" })
  .middleware([rejectLegacyCredentials])
  .inputValidator((d: unknown) =>
    z.object({ phone: z.string().min(1).max(40), password: z.string().max(80) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { loginAccountRow } = await import("./accounts.server");
    return loginAccountRow(data.phone, data.password);
  });

/** Player changes own password: verifies the old password server-side first. */
export const changeMyPassword = createServerFn({ method: "POST" })
  .middleware([rejectLegacyCredentials])
  .inputValidator((d: unknown) =>
    z
      .object({
        phone: z.string().min(1).max(40),
        oldPassword: z.string().max(80),
        newPassword: z.string().min(6).max(80),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { loginAccountRow, patchAccount } = await import("./accounts.server");
    const check = await loginAccountRow(data.phone, data.oldPassword);
    if (!check.ok) return { ok: false as const, error: "Old password is incorrect" };
    await patchAccount(data.phone, { password: data.newPassword });
    return { ok: true as const };
  });

/** Checks if a phone already has an account and returns its permanent UID. */
export const getAppAccountInfo = createServerFn({ method: "POST" })
  .middleware([requireMigrationUser])
  .inputValidator((d: unknown) => z.object({ phone: z.string().min(1).max(40) }).parse(d))
  .handler(async ({ data }) => {
    const { findAccountRow } = await import("./accounts.server");
    const row = await findAccountRow(data.phone);
    return { exists: Boolean(row), uid: row?.uid ?? "" };
  });

/** Current server-side account state so admin balance edits show up for the user. */
export const getAccountState = createServerFn({ method: "POST" })
  .middleware([requireMigrationUser])
  .inputValidator((d: unknown) => z.object({ phone: z.string().min(1).max(40) }).parse(d))
  .handler(async ({ data }) => {
    const { findAccountRow, getGlobalResetAt } = await import("./accounts.server");
    const [row, resetAt] = await Promise.all([findAccountRow(data.phone), getGlobalResetAt()]);
    if (!row) return {
        exists: false as const,
        balance: 0,
        demo: false,
        testAccount: false,
        wallet: "",
        nickname: "",
        resetAt,
      };
    return {
      exists: true as const,
      balance: row.balance ?? 0,
      demo: row.demo,
      testAccount: row.test_account,
      wallet: row.wallet ?? "",
      nickname: row.nickname ?? "",
      resetAt,
    };
  });


/** Full profile for restoring a session on another device/subdomain. */
export const getAppAccountProfile = createServerFn({ method: "POST" })
  .middleware([requireMigrationUser])
  .inputValidator((d: unknown) => z.object({ phone: z.string().min(1).max(40) }).parse(d))
  .handler(async ({ data }) => {
    const { findAccountRow } = await import("./accounts.server");
    const row = await findAccountRow(data.phone);
    if (!row) return { exists: false as const };
    return {
      exists: true as const,
      phone: row.phone,
      uid: row.uid ?? "",
      nickname: row.nickname ?? "",
      wallet: row.wallet ?? "",
      balance: row.balance ?? 0,
      demo: row.demo,
      testAccount: row.test_account,
      joined: row.joined ?? new Date().toISOString().slice(0, 10),
    };
  });

/** Per-user manual (Send Money) deposit block flag, used to hide those options. */
export const getManualDepositBlocked = createServerFn({ method: "POST" })
  .middleware([requireMigrationUser])
  .inputValidator((d: unknown) => z.object({ phone: z.string().max(40) }).parse(d))
  .handler(async ({ data }) => {
    if (!data.phone) return { blocked: false };
    const { findAccountRow } = await import("./accounts.server");
    const row = await findAccountRow(data.phone);
    return { blocked: Boolean(row?.manual_deposit_blocked) };
  });

/** Per-user withdrawal block state, checked by the withdrawal page. */
export const getWithdrawalBlock = createServerFn({ method: "POST" })
  .middleware([requireMigrationUser])
  .inputValidator((d: unknown) => z.object({ phone: z.string().max(40) }).parse(d))
  .handler(async ({ data }) => {
    if (!data.phone) return { blocked: false, message: "" };
    const { findAccountRow } = await import("./accounts.server");
    const row = await findAccountRow(data.phone);
    return {
      blocked: Boolean(row?.withdrawal_blocked),
      message: row?.withdrawal_block_message ?? "",
    };
  });

/** Admin: block/unblock withdrawal using the player's game ID (UID). */
export const setWithdrawalBlockByUid = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({
        password: z.string(),
        uid: z.string().min(1).max(40),
        blocked: z.boolean(),
        message: z.string().max(500).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { findAccountByUid, patchAccount } = await import("./accounts.server");
    assertAdmin(data.password);
    const row = await findAccountByUid(data.uid.trim());
    if (!row) return { ok: false as const, error: "এই গেম আইডি পাওয়া যায়নি" };
    await patchAccount(row.phone, {
      withdrawal_blocked: data.blocked,
      ...(data.message !== undefined ? { withdrawal_block_message: data.message } : {}),
    });
    return { ok: true as const, phone: row.phone, uid: row.uid };
  });

/** Admin: zero all balances and wipe every deposit + withdrawal record. */
export const resetAllBalancesAndRecords = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z.object({ password: z.string(), adminPassword: z.string().max(200) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { checkAdminPassword } = await import("./admin-pass.server");
    const { resetAllBalancesAndHistory } = await import("./accounts.server");
    assertAdmin(data.password);
    if (!(await checkAdminPassword(data.adminPassword))) throw new Error("এডমিন পাসওয়ার্ড ভুল");
    return resetAllBalancesAndHistory();
  });

/** Per-account custom agent cash-out charge set by admin (null = auto formula). */
export const getCashoutCharge = createServerFn({ method: "POST" })
  .middleware([requireMigrationUser])
  .inputValidator((d: unknown) => z.object({ phone: z.string().min(1).max(40) }).parse(d))
  .handler(async ({ data }) => {
    const { findAccountRow } = await import("./accounts.server");
    const row = await findAccountRow(data.phone);
    const raw = row?.cashout_charge;
    return { charge: raw === null || raw === undefined ? null : raw };
  });
