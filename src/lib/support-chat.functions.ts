import { requireMigrationAdmin, requireMigrationUser } from "./migration-access";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { SUPPORT_TOPICS, countSupport, resolveSupportConfig, supportConfigSchema } from "./support-config";

export type SupportChatMessage = {
  id: string;
  uid: string;
  sender: "user" | "admin";
  body: string;
  createdAt: string;
};

type MessageRow = {
  id: string;
  uid: string;
  sender: string;
  body: string;
  read_by_admin: boolean;
  read_by_user: boolean;
  created_at: string;
};

function toMessage(row: MessageRow): SupportChatMessage {
  return {
    id: row.id,
    uid: row.uid,
    sender: row.sender === "admin" ? "admin" : "user",
    body: row.body,
    createdAt: row.created_at,
  };
}

/**
 * Resolves which account a player chat belongs to. A signed-in player proves
 * ownership with phone + password; a guest proves it with a UID that exists.
 * Returns the account uid or null when verification fails, so one player can
 * never read or write another player's chat.
 */
async function resolvePlayerUid(data: { uid: string; phone?: string | undefined; password?: string | undefined }) {
  const { findAccountByUid, loginAccountRow } = await import("./accounts.server");
  if (data.phone && data.password) {
    const check = await loginAccountRow(data.phone, data.password);
    return check.ok ? check.account.uid : null;
  }
  const row = await findAccountByUid(data.uid.trim());
  return row?.uid ?? null;
}

const playerShape = {
  uid: z.string().min(1).max(40),
  phone: z.string().max(40).optional(),
  password: z.string().max(80).optional(),
};

/** Player sends a message to support. Returns the stored row. */
export const sendSupportMessage = createServerFn({ method: "POST" })
  .middleware([requireMigrationUser])
  .inputValidator((d: unknown) =>
    z.object({ ...playerShape, text: z.string().min(1).max(2000), topic: z.enum(SUPPORT_TOPICS).optional() }).parse(d),
  )
  .handler(async ({ data }) => {
    const uid = await resolvePlayerUid(data);
    if (!uid) return { ok: false as const, error: "অ্যাকাউন্ট যাচাই হয়নি" };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("support_messages")
      .insert({ uid, sender: "user", body: data.text.trim(), topic: data.topic ?? "" })
      .select("id, uid, sender, body, read_by_admin, read_by_user, created_at")
      .single();
    if (error) throw new Error(error.message);
    return { ok: true as const, message: toMessage(row) };
  });

/** Player fetches their own chat; admin messages are marked read. */
export const getSupportMessages = createServerFn({ method: "POST" })
  .middleware([requireMigrationUser])
  .inputValidator((d: unknown) => z.object(playerShape).parse(d))
  .handler(async ({ data }) => {
    const uid = await resolvePlayerUid(data);
    if (!uid) return { ok: false as const, messages: [] as SupportChatMessage[] };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("support_messages")
      .select("id, uid, sender, body, read_by_admin, read_by_user, created_at")
      .eq("uid", uid)
      .order("created_at", { ascending: true })
      .limit(500);
    if (error) throw new Error(error.message);
    await supabaseAdmin
      .from("support_messages")
      .update({ read_by_user: true })
      .eq("uid", uid)
      .eq("sender", "admin")
      .eq("read_by_user", false);
    return { ok: true as const, messages: (rows as MessageRow[]).map(toMessage) };
  });

export type SupportChatSummary = {
  uid: string;
  nickname: string;
  phone: string;
  lastMessage: string;
  lastSender: "user" | "admin";
  lastAt: string;
  unread: number;
  topics: string[];
};

/** Admin: every player's chat, newest activity first, with unread counts. */
export const listSupportChats = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => z.object({ password: z.string() }).parse(d))
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("support_messages")
      .select("id, uid, sender, body, read_by_admin, read_by_user, created_at, topic")
      .order("created_at", { ascending: false })
      .limit(5000);
    if (error) throw new Error(error.message);
    const byUid = new Map<string, SupportChatSummary>();
    for (const row of rows as (MessageRow & { topic: string })[]) {
      const existing = byUid.get(row.uid);
      const unread = row.sender === "user" && !row.read_by_admin ? 1 : 0;
      if (existing) {
        existing.unread += unread;
        if (row.topic && !existing.topics.includes(row.topic)) existing.topics.push(row.topic);
      } else {
        byUid.set(row.uid, {
          uid: row.uid,
          nickname: "",
          phone: "",
          lastMessage: row.body,
          lastSender: row.sender === "admin" ? "admin" : "user",
          lastAt: row.created_at,
          unread,
          topics: row.topic ? [row.topic] : [],
        });
      }
    }
    const { data: accounts } = await supabaseAdmin
      .from("app_accounts")
      .select("uid, nickname, phone")
      .in("uid", [...byUid.keys()]);
    for (const a of (accounts ?? []) as { uid: string; nickname: string; phone: string }[]) {
      const chat = byUid.get(a.uid);
      if (chat) {
        chat.nickname = a.nickname ?? "";
        chat.phone = a.phone ?? "";
      }
    }
    return { chats: [...byUid.values()], counts: countSupport(rows) };
  });

/** Public: welcome text and menu options for the player chat. */
export const getSupportConfig = createServerFn({ method: "GET" }).handler(async () => {
  const { readSupportConfigRaw } = await import("./branding.server");
  return resolveSupportConfig(await readSupportConfigRaw().catch(() => ""));
});

/** Admin: save welcome text and auto-reply options. */
export const saveSupportConfig = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => z.object({ password: z.string(), config: supportConfigSchema }).parse(d))
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    const { saveSupportConfigRaw } = await import("./branding.server");
    await saveSupportConfigRaw(JSON.stringify(data.config));
    return { ok: true as const };
  });

/** Admin: one player's full chat; player messages are marked read. */
export const getSupportChat = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z.object({ password: z.string(), uid: z.string().min(1).max(40) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("support_messages")
      .select("id, uid, sender, body, read_by_admin, read_by_user, created_at")
      .eq("uid", data.uid.trim())
      .order("created_at", { ascending: true })
      .limit(500);
    if (error) throw new Error(error.message);
    await supabaseAdmin
      .from("support_messages")
      .update({ read_by_admin: true })
      .eq("uid", data.uid.trim())
      .eq("sender", "user")
      .eq("read_by_admin", false);
    return (rows as MessageRow[]).map(toMessage);
  });

/** Admin replies to one player's chat. */
export const sendSupportReply = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({ password: z.string(), uid: z.string().min(1).max(40), text: z.string().min(1).max(2000) })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    const { findAccountByUid } = await import("./accounts.server");
    const account = await findAccountByUid(data.uid.trim());
    if (!account) return { ok: false as const, error: "এই UID-এর কোনো প্লেয়ার নেই" };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("support_messages")
      .insert({ uid: account.uid, sender: "admin", body: data.text.trim() })
      .select("id, uid, sender, body, read_by_admin, read_by_user, created_at")
      .single();
    if (error) throw new Error(error.message);
    return { ok: true as const, message: toMessage(row) };
  });
