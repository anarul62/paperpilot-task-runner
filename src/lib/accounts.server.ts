import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type AccountRow = {
  phone: string;
  uid: string;
  nickname: string;
  wallet: string;
  balance: number;
  demo: boolean;
  test_account: boolean;
  manual_deposit_blocked: boolean;
  withdrawal_blocked: boolean;
  withdrawal_block_message: string;
  cashout_charge: number | null;
  password: string;
  joined: string;
  last_seen: string;
  created_at: string;
};

export type AccountUpsert = {
  phone: string;
  uid?: string | undefined;
  nickname?: string | undefined;
  wallet?: string | undefined;
  balance?: number | undefined;
  demo?: boolean | undefined;
  test_account?: boolean | undefined;
  password?: string | undefined;
  joined?: string | undefined;
};

const SELECT_COLS =
  "phone, uid, nickname, wallet, balance, demo, test_account, manual_deposit_blocked, withdrawal_blocked, withdrawal_block_message, cashout_charge, password, joined, last_seen, created_at";

/** Saves (or updates) a user account row so the admin panel always sees every account. */
export async function findAccountRow(phone: string) {
  const { data, error } = await supabaseAdmin
    .from("app_accounts")
    .select(SELECT_COLS)
    .eq("phone", phone)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data) ?? null;
}

export async function upsertAccount(input: AccountUpsert) {
  // A phone number keeps its very first UID forever.
  const existing = await findAccountRow(input.phone);
  const uid = existing?.uid || input.uid;

  const row = {
    phone: input.phone,
    last_seen: new Date().toISOString(),
    ...(uid ? { uid } : {}),
    ...(input.nickname !== undefined ? { nickname: input.nickname } : {}),
    ...(input.wallet !== undefined ? { wallet: input.wallet } : {}),
    ...(input.balance !== undefined ? { balance: input.balance } : {}),
    ...(input.demo !== undefined ? { demo: input.demo } : {}),
    ...(input.test_account !== undefined ? { test_account: input.test_account } : {}),
    ...(input.password !== undefined && input.password !== ""
      ? { password: input.password }
      : {}),
    ...(input.joined !== undefined ? { joined: input.joined } : {}),
  };

  const { error } = await supabaseAdmin
    .from("app_accounts")
    .upsert(row, { onConflict: "phone" });
  if (error) throw new Error(error.message);
  return { ok: true as const, uid: uid ?? "" };
}


export async function listAccountRows(limit = 500) {
  const { data, error } = await supabaseAdmin
    .from("app_accounts")
    .select(SELECT_COLS)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []).map(row => ({ ...row, password: "" }));
}

export async function removeAccount(phone: string) {
  const { error } = await supabaseAdmin.from("app_accounts").delete().eq("phone", phone);
  if (error) throw new Error(error.message);
  return { ok: true as const };
}

/** Server-side login so accounts created on any device (e.g. admin demo accounts) work. */
export async function loginAccountRow(phone: string, password: string) {
  const { data, error } = await supabaseAdmin
    .from("app_accounts")
    .select(SELECT_COLS)
    .eq("phone", phone)
    .maybeSingle();
  if (error) throw new Error(error.message);
  const row = data;
  if (!row) return { ok: false as const, error: "অ্যাকাউন্ট পাওয়া যায়নি" };
  if ((row.password ?? "") !== password) return { ok: false as const, error: "পাসওয়ার্ড ভুল" };
  return { ok: true as const, account: row };
}

/** Admin edit: set absolute balance, demo flag or password on an existing account. */
export async function patchAccount(
  phone: string,
  patch: {
    balance?: number | undefined;
    demo?: boolean | undefined;
    test_account?: boolean | undefined;
    manual_deposit_blocked?: boolean | undefined;
    withdrawal_blocked?: boolean | undefined;
    withdrawal_block_message?: string | undefined;
    cashout_charge?: number | null | undefined;
    password?: string | undefined;
    uid?: string | undefined;
  },
) {
  const row = {
    ...(patch.uid ? { uid: patch.uid } : {}),
    ...(patch.balance !== undefined ? { balance: patch.balance } : {}),
    ...(patch.demo !== undefined ? { demo: patch.demo } : {}),
    ...(patch.test_account !== undefined ? { test_account: patch.test_account } : {}),
    ...(patch.manual_deposit_blocked !== undefined
      ? { manual_deposit_blocked: patch.manual_deposit_blocked }
      : {}),
    ...(patch.withdrawal_blocked !== undefined
      ? { withdrawal_blocked: patch.withdrawal_blocked }
      : {}),
    ...(patch.withdrawal_block_message !== undefined
      ? { withdrawal_block_message: patch.withdrawal_block_message }
      : {}),
    ...(patch.cashout_charge !== undefined ? { cashout_charge: patch.cashout_charge } : {}),
    ...(patch.password !== undefined && patch.password !== ""
      ? { password: patch.password }
      : {}),
  };
  if (Object.keys(row).length === 0) return { ok: true as const };
  const { error } = await supabaseAdmin.from("app_accounts").update(row).eq("phone", phone);
  if (error) throw new Error(error.message);
  return { ok: true as const };
}

/** Looks a player up by their game ID (UID) so admins can act on it directly. */
export async function findAccountByUid(uid: string) {
  const { data, error } = await supabaseAdmin
    .from("app_accounts")
    .select(SELECT_COLS)
    .eq("uid", uid)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data) ?? null;
}

/** Global reset marker so old devices drop their locally cached history too. */
export async function getGlobalResetAt(): Promise<string | null> {
  const { data, error } = await supabaseAdmin
    .from("site_config")
    .select("global_reset_at")
    .eq("id", "default")
    .maybeSingle();
  if (error) return null;
  return (parseMigrationValue0((data as Record<string, unknown> | null)?.["global_reset_at"])) ?? null;
}

/** One-click reset: zero every balance and wipe all deposit + withdrawal history. */
export async function resetAllBalancesAndHistory() {
  const now = new Date().toISOString();

  const { error: balErr } = await supabaseAdmin
    .from("app_accounts")
    .update({ balance: 0, updated_at: now })
    .neq("phone", "");
  if (balErr) throw new Error(balErr.message);

  const { error: depErr } = await supabaseAdmin.from("deposit_orders").delete().neq("order_sn", "");
  if (depErr) throw new Error(depErr.message);

  const { error: wdErr } = await supabaseAdmin
    .from("withdrawal_requests")
    .delete()
    .neq("order_sn", "");
  if (wdErr) throw new Error(wdErr.message);

  await supabaseAdmin.from("withdrawal_resets").delete().neq("phone", "");

  const { error: cfgErr } = await supabaseAdmin
    .from("site_config")
    .update({ global_reset_at: now, updated_at: now })
    .eq("id", "default");
  if (cfgErr) throw new Error(cfgErr.message);

  return { ok: true as const, resetAt: now };
}

function parseMigrationValue0(input: unknown): string | null {
  
  if (!migrationScoped20(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationScoped20(value: unknown): value is string | null { return (value === null || typeof value === "string"); }
