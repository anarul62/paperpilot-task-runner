import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type SendMoneyLogRow = {
  id: string;
  session_id: string;
  method: string;
  amount: number;
  wallet: string;
  phone: string;
  client_uid: string;
  opened_at: string;
  expired_at: string | null;
  submitted_at: string | null;
  trx_id: string;
};

export async function logPageOpen(input: {
  sessionId: string;
  method: string;
  amount: number;
  wallet: string;
  phone: string;
  clientUid: string;
}) {
  const { error } = await supabaseAdmin.from("send_money_logs").upsert(
    {
      session_id: input.sessionId,
      method: input.method,
      amount: input.amount,
      wallet: input.wallet,
      phone: input.phone,
      client_uid: input.clientUid,
      opened_at: new Date().toISOString(),
    },
    { onConflict: "session_id", ignoreDuplicates: true },
  );
  if (error) return { ok: false as const };
  return { ok: true as const };
}

export async function logPageEvent(input: {
  sessionId: string;
  event: "expired" | "submitted";
  trxId?: string | undefined;
  wallet?: string | undefined;
}) {
  const patch: {
    expired_at?: string;
    submitted_at?: string;
    trx_id?: string;
    wallet?: string;
  } = {};
  if (input.event === "expired") patch["expired_at"] = new Date().toISOString();
  else patch["submitted_at"] = new Date().toISOString();
  if (input.trxId) patch["trx_id"] = input.trxId;
  if (input.wallet) patch["wallet"] = input.wallet;

  const { error } = await supabaseAdmin
    .from("send_money_logs")
    .update(patch)
    .eq("session_id", input.sessionId);
  if (error) return { ok: false as const };
  return { ok: true as const };
}

export async function readLogs(limit: number): Promise<SendMoneyLogRow[]> {
  const { data } = await supabaseAdmin
    .from("send_money_logs")
    .select("*")
    .order("opened_at", { ascending: false })
    .limit(limit);
  return (data ?? []);
}

export async function clearLogs() {
  await supabaseAdmin.from("send_money_logs").delete().neq("session_id", "");
  return { ok: true as const };
}
