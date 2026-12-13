import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { botEventOf, formatBotMessage, type BotEvent, type BotKind } from "./finance-bot-format";

export type FinanceBotSettings = {
  bot_token: string;
  chat_id: string;
  deposit_enabled: boolean;
  withdrawal_enabled: boolean;
  started_at: string | null;
};

const MAX_SENDS_PER_RUN = 15;

export async function loadBotSettings(): Promise<FinanceBotSettings> {
  const { data } = await supabaseAdmin
    .from("finance_bot_settings")
    .select("bot_token, chat_id, deposit_enabled, withdrawal_enabled, started_at")
    .eq("id", "default")
    .maybeSingle();
  return {
    bot_token: data?.bot_token ?? "",
    chat_id: data?.chat_id ?? "",
    deposit_enabled: data?.deposit_enabled ?? true,
    withdrawal_enabled: data?.withdrawal_enabled ?? true,
    started_at: data?.started_at ?? null,
  };
}

export async function sendTelegram(token: string, chatId: string, text: string) {
  const res = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
  });
  const body = parseMigrationValue1((await res.json().catch(() => null)));
  if (!res.ok || !body?.ok) {
    throw new Error(`Telegram [${res.status}]: ${body?.description ?? "send failed"}`);
  }
}

type Candidate = {
  kind: BotKind;
  event: BotEvent;
  orderSn: string;
  phone: string;
  uid: string;
  amount: number;
  withdrawType: string;
  createdAt: string;
};

async function collectCandidates(s: FinanceBotSettings): Promise<Candidate[]> {
  const out: Candidate[] = [];
  if (s.deposit_enabled) {
    const { data } = await supabaseAdmin
      .from("deposit_orders")
      .select("order_sn, phone, amount, status, client_uid, created_at")
      .order("created_at", { ascending: false })
      .limit(300);
    for (const r of data ?? []) {
      const event = botEventOf("deposit", r.status);
      if (!event) continue;
      out.push({
        kind: "deposit",
        event,
        orderSn: r.order_sn,
        phone: r.phone ?? "",
        uid: r.client_uid ?? "",
        amount: r.amount ?? 0,
        withdrawType: "",
        createdAt: r.created_at,
      });
    }
  }
  if (s.withdrawal_enabled) {
    const { data } = await supabaseAdmin
      .from("withdrawal_requests")
      .select("order_sn, phone, amount, status, channel, created_at")
      .order("updated_at", { ascending: false })
      .limit(300);
    for (const r of data ?? []) {
      const event = botEventOf("withdrawal", r.status);
      if (!event) continue;
      out.push({
        kind: "withdrawal",
        event,
        orderSn: r.order_sn,
        phone: r.phone ?? "",
        uid: "",
        amount: r.amount ?? 0,
        withdrawType: (r.channel ?? "").toUpperCase(),
        createdAt: r.created_at,
      });
    }
  }
  return out;
}

async function alreadyLogged(cands: Candidate[]) {
  const seen = new Set<string>();
  const orders = [...new Set(cands.map((c) => c.orderSn))];
  for (let i = 0; i < orders.length; i += 100) {
    const { data } = await supabaseAdmin
      .from("finance_bot_logs")
      .select("kind, order_sn, event")
      .in("order_sn", orders.slice(i, i + 100));
    for (const r of data ?? []) seen.add(`${r.kind}|${r.order_sn}|${r.event}`);
  }
  return seen;
}

async function fillUids(cands: Candidate[]) {
  const phones = [...new Set(cands.filter((c) => !c.uid && c.phone).map((c) => c.phone))];
  if (phones.length === 0) return;
  const map = new Map<string, string>();
  for (let i = 0; i < phones.length; i += 100) {
    const { data } = await supabaseAdmin
      .from("app_accounts")
      .select("phone, uid")
      .in("phone", phones.slice(i, i + 100));
    for (const r of data ?? []) if (r.uid) map.set(r.phone, r.uid);
  }
  for (const c of cands) if (!c.uid) c.uid = map.get(c.phone) ?? c.phone;
}

/**
 * Sends one Telegram message for every deposit/withdrawal status not yet announced.
 * With `baseline`, current statuses are recorded as handled without sending,
 * so turning the bot on never floods the chat with old history.
 */
export async function runFinanceBot(opts: { baseline?: boolean } = {}) {
  const s = await loadBotSettings();
  if (!opts.baseline && (!s.bot_token || !s.chat_id || !s.started_at)) {
    return { sent: 0, failed: 0, skipped: 0 };
  }
  const all = await collectCandidates(
    opts.baseline ? { ...s, deposit_enabled: true, withdrawal_enabled: true } : s,
  );
  const seen = await alreadyLogged(all);
  const fresh = all.filter((c) => !seen.has(`${c.kind}|${c.orderSn}|${c.event}`));
  let sent = 0;
  let failed = 0;
  let skipped = 0;

  if (opts.baseline) {
    for (let i = 0; i < fresh.length; i += 200) {
      const rows = fresh.slice(i, i + 200).map((c) => ({
        kind: c.kind,
        event: c.event,
        order_sn: c.orderSn,
        amount: c.amount,
        withdraw_type: c.withdrawType,
        status: "skipped",
      }));
      await supabaseAdmin
        .from("finance_bot_logs")
        .upsert(rows, { onConflict: "kind,order_sn,event", ignoreDuplicates: true });
    }
    return { sent: 0, failed: 0, skipped: fresh.length };
  }

  // Oldest first so the chat reads in order.
  const batch = fresh.toSorted((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(0, MAX_SENDS_PER_RUN);
  await fillUids(batch);

  for (const c of batch) {
    // Claim the event first so two runs at once never send the same message twice.
    const { data: claimed } = await supabaseAdmin
      .from("finance_bot_logs")
      .upsert(
        {
          kind: c.kind,
          event: c.event,
          order_sn: c.orderSn,
          uid: c.uid,
          amount: c.amount,
          withdraw_type: c.withdrawType,
          status: "sending",
        },
        { onConflict: "kind,order_sn,event", ignoreDuplicates: true },
      )
      .select("id");
    const id = claimed?.[0]?.id;
    if (!id) {
      skipped += 1;
      continue;
    }
    try {
      await sendTelegram(s.bot_token, s.chat_id, formatBotMessage(c));
      await supabaseAdmin.from("finance_bot_logs").update({ status: "sent" }).eq("id", id);
      sent += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("[finance-bot] send failed", msg);
      await supabaseAdmin
        .from("finance_bot_logs")
        .update({ status: "failed", error: msg.slice(0, 300) })
        .eq("id", id);
      failed += 1;
    }
  }
  return { sent, failed, skipped };
}

/** Fire after a deposit/withdrawal change; never breaks the caller. */
export async function kickFinanceBot() {
  try {
    await runFinanceBot();
  } catch (err) {
    console.error("[finance-bot] run failed", err instanceof Error ? err.message : err);
  }
}

export async function saveBotSettings(input: {
  bot_token: string;
  chat_id: string;
  deposit_enabled: boolean;
  withdrawal_enabled: boolean;
}) {
  const current = await loadBotSettings();
  const now = new Date().toISOString();
  if (!current.started_at) await runFinanceBot({ baseline: true });
  const { error } = await supabaseAdmin.from("finance_bot_settings").upsert({
    id: "default",
    ...input,
    started_at: current.started_at ?? now,
    updated_at: now,
  });
  if (error) throw new Error(error.message);
}

export async function botOverview() {
  
  const [pendingDeposits, completedDeposits, pendingWithdrawals, completedWithdrawals] =
    await Promise.all([
      count("deposit_orders", "pending"),
      count("deposit_orders", "paid"),
      count("withdrawal_requests", "pending"),
      count("withdrawal_requests", "success"),
    ]);

  const [{ data: deps }, { data: wds }] = await Promise.all([
    supabaseAdmin
      .from("deposit_orders")
      .select("order_sn, phone, client_uid, amount, status, created_at")
      .order("created_at", { ascending: false })
      .limit(10),
    supabaseAdmin
      .from("withdrawal_requests")
      .select("order_sn, phone, amount, status, channel, created_at")
      .order("created_at", { ascending: false })
      .limit(10),
  ]);
  const phones = [...new Set([...(deps ?? []), ...(wds ?? [])].map((r) => r.phone).filter(Boolean))];
  const uidMap = new Map<string, string>();
  if (phones.length) {
    const { data } = await supabaseAdmin.from("app_accounts").select("phone, uid").in("phone", phones);
    for (const r of data ?? []) uidMap.set(r.phone, r.uid);
  }
  return {
    pendingDeposits,
    completedDeposits,
    pendingWithdrawals,
    completedWithdrawals,
    recentDeposits: (deps ?? []).map((r) => ({
      order_sn: r.order_sn,
      uid: r.client_uid || uidMap.get(r.phone) || r.phone,
      amount: r.amount ?? 0,
      status: r.status,
    })),
    recentWithdrawals: (wds ?? []).map((r) => ({
      order_sn: r.order_sn,
      uid: uidMap.get(r.phone) || r.phone,
      amount: r.amount ?? 0,
      status: r.status,
      channel: r.channel,
    })),
  };
}

export async function listBotLogs(page: number, pageSize = 50) {
  const from = (page - 1) * pageSize;
  const { data, count, error } = await supabaseAdmin
    .from("finance_bot_logs")
    .select("id, kind, event, order_sn, uid, amount, withdraw_type, status, error, created_at", {
      count: "exact",
    })
    .neq("status", "skipped")
    .order("created_at", { ascending: false })
    .range(from, from + pageSize - 1);
  if (error) throw new Error(error.message);
  return { rows: data ?? [], total: count ?? 0 };
}

const count = async (table: "deposit_orders" | "withdrawal_requests", status: string) => {
    const { count: n } = await supabaseAdmin
      .from(table)
      .select("id", { count: "exact", head: true })
      .eq("status", status);
    return n ?? 0;
  };

function parseMigrationValue1(input: unknown): { ok?: boolean; description?: string } | null {
  
  if (!migrationScoped18(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }

function migrationScoped18(value: unknown): value is { ok?: boolean; description?: string } | null { return (value === null || (migrationRecord(value) && (value["ok"] === undefined || typeof value["ok"] === "boolean") && (value["description"] === undefined || typeof value["description"] === "string"))); }
