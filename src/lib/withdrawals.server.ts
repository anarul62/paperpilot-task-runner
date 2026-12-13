import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type WithdrawalRow = {
  id: string;
  order_sn: string;
  phone: string;
  wallet: string;
  channel: string;
  amount: number;
  status: string;
  remark: string;
  created_at: string;
};

const COLS = "id, order_sn, phone, wallet, channel, amount, status, remark, created_at";

export async function insertWithdrawalRow(input: {
  order_sn: string;
  phone: string;
  wallet: string;
  channel: string;
  amount: number;
  status: string;
  remark: string;
}) {
  const { data, error } = await supabaseAdmin
    .from("withdrawal_requests")
    .insert(input)
    .select(COLS)
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function listWithdrawalRows(phone?: string) {
  let q = supabaseAdmin
    .from("withdrawal_requests")
    .select(COLS)
    .order("created_at", { ascending: false })
    .limit(500);
  if (phone) q = q.eq("phone", phone);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data ?? []) as WithdrawalRow[];
}

export async function setWithdrawalRowStatus(order_sn: string, status: string, remark?: string) {
  const patch: { status: string; remark?: string } = { status };
  if (remark !== undefined) patch.remark = remark;
  const { data, error } = await supabaseAdmin
    .from("withdrawal_requests")
    .update(patch)
    .eq("order_sn", order_sn)
    .select(COLS)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data) ?? null;
}

/**
 * Backfills withdrawal history that only existed in a user's browser storage.
 * Rows already present (matched by order number) are skipped, so it is safe to
 * call on every visit.
 */
export async function backfillWithdrawalRows(
  rows: {
    order_sn: string;
    phone: string;
    wallet: string;
    channel: string;
    amount: number;
    status: string;
    created_at: string;
  }[],
) {
  if (rows.length === 0) return { inserted: 0 };
  const orders = rows.map((r) => r.order_sn);
  const { data: existing, error: readError } = await supabaseAdmin
    .from("withdrawal_requests")
    .select("order_sn")
    .in("order_sn", orders);
  if (readError) throw new Error(readError.message);
  const known = new Set((existing ?? []).map((r) => r.order_sn));
  const missing = rows.filter((r) => !known.has(r.order_sn));
  if (missing.length === 0) return { inserted: 0 };
  const { error } = await supabaseAdmin
    .from("withdrawal_requests")
    .insert(missing.map((r) => ({ ...r, remark: "backfill" })));
  if (error) throw new Error(error.message);
  return { inserted: missing.length };
}


/** Admin "reset" for a user's withdrawal history: drop rows + remember the cut-off. */
export async function resetWithdrawalRowsForPhone(phone: string) {
  const { error: delError } = await supabaseAdmin
    .from("withdrawal_requests")
    .delete()
    .eq("phone", phone);
  if (delError) throw new Error(delError.message);
  const reset_at = new Date().toISOString();
  const { error } = await supabaseAdmin
    .from("withdrawal_resets")
    .upsert({ phone, reset_at, updated_at: reset_at }, { onConflict: "phone" });
  if (error) throw new Error(error.message);
  return { reset_at };
}

/** Cut-off time after which a user's local withdrawal history is valid again. */
export async function getWithdrawalResetAt(phone: string) {
  const { data, error } = await supabaseAdmin
    .from("withdrawal_resets")
    .select("reset_at")
    .eq("phone", phone)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return { reset_at: (data?.reset_at) ?? null };
}

/** Public live feed: recent successful withdrawals with their account UID. */
export async function listLiveWithdrawalFeed() {
  const { data, error } = await supabaseAdmin
    .from("withdrawal_requests")
    .select("order_sn, phone, amount, created_at")
    .eq("status", "success")
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) throw new Error(error.message);
  const rows = data ?? [];
  const phones = [...new Set(rows.map((r) => r.phone).filter(Boolean))];
  const uidByPhone = new Map<string, string>();
  if (phones.length) {
    const { data: accounts } = await supabaseAdmin
      .from("app_accounts")
      .select("phone, uid")
      .in("phone", phones);
    for (const a of accounts ?? []) uidByPhone.set(a.phone, a.uid);
  }
  return rows.map((r) => ({
    order: r.order_sn,
    uid: uidByPhone.get(r.phone) || r.phone,
    amount: r.amount ?? 0,
    createdAt: r.created_at,
  }));
}
