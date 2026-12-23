import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  SUPPORT_BUCKET,
  SUPPORT_TICKET_STATUSES,
  supportImagePath,
  supportImageHeaderType,
  supportImageProblem,
  type SupportChatMessage,
  type SupportImage,
  type SupportImageType,
  type SupportTicket,
} from "./support-tickets";

const MESSAGE_COLS = "id, uid, ticket_id, sender, body, images, created_at";
const TICKET_COLS =
  "id, ticket_no, session_id, uid, status, topic, last_message, last_sender, last_message_at, unread_admin, created_at, closed_at";

const messageRow = z.object({
  id: z.string(),
  uid: z.string(),
  ticket_id: z.string().nullable(),
  sender: z.string(),
  body: z.string(),
  images: z.array(z.string()).nullable(),
  created_at: z.string(),
});
type MessageRow = z.infer<typeof messageRow>;

const ticketRow = z.object({
  id: z.string(),
  ticket_no: z.string(),
  session_id: z.string(),
  uid: z.string(),
  status: z.enum(SUPPORT_TICKET_STATUSES),
  topic: z.string(),
  last_message: z.string(),
  last_sender: z.string(),
  last_message_at: z.string(),
  unread_admin: z.number(),
  created_at: z.string(),
  closed_at: z.string().nullable(),
});
type TicketRow = z.infer<typeof ticketRow>;

const postResult = z.union([
  z.object({ ok: z.literal(true), new_ticket: z.boolean(), message: messageRow, ticket: ticketRow }),
  z.object({ ok: z.literal(false), error: z.string() }),
]);

function toTicket(row: TicketRow): SupportTicket {
  return {
    id: row.id,
    ticketNo: row.ticket_no,
    sessionId: row.session_id,
    uid: row.uid,
    status: row.status,
    topic: row.topic,
    lastMessage: row.last_message,
    lastSender: row.last_sender === "admin" ? "admin" : "user",
    lastAt: row.last_message_at,
    unread: row.unread_admin,
    createdAt: row.created_at,
    closedAt: row.closed_at,
    nickname: "",
    phone: "",
  };
}

/** Private images are only ever handed out as short-lived signed links. */
async function signImages(rows: MessageRow[]): Promise<Map<string, string>> {
  const paths = [...new Set(rows.flatMap((row) => row.images ?? []))];
  const urls = new Map<string, string>();
  if (paths.length === 0) return urls;
  const { data } = await supabaseAdmin.storage.from(SUPPORT_BUCKET).createSignedUrls(paths, 60 * 60);
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
  }
  return urls;
}

async function toMessages(rows: MessageRow[]): Promise<SupportChatMessage[]> {
  const urls = await signImages(rows);
  return rows.map((row) => ({
    id: row.id,
    uid: row.uid,
    ticketId: row.ticket_id ?? "",
    sender: row.sender === "admin" ? "admin" : "user",
    body: row.body,
    images: (row.images ?? []).flatMap((path): SupportImage[] => {
      const url = urls.get(path);
      return url ? [{ path, url }] : [];
    }),
    createdAt: row.created_at,
  }));
}

/** Stores one message atomically: reuses the member's active ticket or opens a new one. */
export async function postSupportMessage(input: {
  uid: string;
  userId: string;
  sender: "user" | "admin";
  body: string;
  topic: string;
  images: string[];
  ticketId?: string;
}) {
  for (const path of input.images) {
    const { data: image, error: imageError } = await supabaseAdmin.storage.from(SUPPORT_BUCKET).download(path);
    if (imageError || !image || supportImageProblem(image.type, image.size)) {
      return { ok: false as const, error: "invalid_image" };
    }
    const type = supportImageHeaderType(new Uint8Array(await image.slice(0, 12).arrayBuffer()));
    if (type !== image.type) return { ok: false as const, error: "invalid_image" };
  }
  const { data, error } = await supabaseAdmin.rpc("support_post_message", {
    p_uid: input.uid,
    p_user_id: input.userId,
    p_sender: input.sender,
    p_body: input.body,
    p_topic: input.topic,
    p_images: input.images,
    ...(input.ticketId ? { p_ticket_id: input.ticketId } : {}),
  });
  if (error) throw new Error(error.message);
  const result = postResult.parse(data);
  if (!result.ok) return { ok: false as const, error: result.error };
  const [message] = await toMessages([result.message]);
  if (!message) throw new Error("Message was not stored");
  return { ok: true as const, message, ticket: toTicket(result.ticket), newTicket: result.new_ticket };
}

export async function activeTicketFor(uid: string): Promise<SupportTicket | null> {
  const { data, error } = await supabaseAdmin
    .from("support_tickets")
    .select(TICKET_COLS)
    .eq("uid", uid)
    .neq("status", "closed")
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? toTicket(ticketRow.parse(data)) : null;
}

export async function ticketById(id: string): Promise<SupportTicket | null> {
  const { data, error } = await supabaseAdmin.from("support_tickets").select(TICKET_COLS).eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const ticket = toTicket(ticketRow.parse(data));
  const [withAccount] = await attachAccounts([ticket]);
  return withAccount ?? ticket;
}

export async function ticketMessages(ticketId: string, before?: { createdAt: string; id: string }) {
  let query = supabaseAdmin.from("support_messages").select(MESSAGE_COLS, { count: "exact" }).eq("ticket_id", ticketId);
  if (before) query = query.or(`created_at.lt.${before.createdAt},and(created_at.eq.${before.createdAt},id.lt.${before.id})`);
  const { data, error, count } = await query.order("created_at", { ascending: false }).order("id", { ascending: false }).limit(50);
  if (error) throw new Error(error.message);
  const rows = z.array(messageRow).parse(data);
  return { messages: await toMessages(rows.toReversed()), hasMore: (count ?? 0) > rows.length };
}

export async function markReadByUser(ticketId: string) {
  await supabaseAdmin
    .from("support_messages")
    .update({ read_by_user: true })
    .eq("ticket_id", ticketId)
    .eq("sender", "admin")
    .eq("read_by_user", false);
}

export async function markReadByAdmin(ticketId: string) {
  await supabaseAdmin
    .from("support_messages")
    .update({ read_by_admin: true })
    .eq("ticket_id", ticketId)
    .eq("sender", "user")
    .eq("read_by_admin", false);
  await supabaseAdmin.from("support_tickets").update({ unread_admin: 0 }).eq("id", ticketId).gt("unread_admin", 0);
}

async function attachAccounts(tickets: SupportTicket[]): Promise<SupportTicket[]> {
  const uids = [...new Set(tickets.map((t) => t.uid))];
  if (uids.length === 0) return tickets;
  const { data } = await supabaseAdmin.from("app_accounts").select("uid, nickname, phone").in("uid", uids);
  const byUid = new Map((data ?? []).map((a) => [a.uid, a]));
  return tickets.map((t) => {
    const account = byUid.get(t.uid);
    return account ? { ...t, nickname: account.nickname ?? "", phone: account.phone ?? "" } : t;
  });
}

/** Admin list: active or closed tickets, optionally searched by ticket ID, UID, phone or name. */
export async function listTickets(view: "active" | "closed", search: string, offset: number, topic: string) {
  const term = search.replace(/[^\p{L}\p{N}+ _-]/gu, "").trim().slice(0, 60);
  let query = supabaseAdmin.from("support_tickets").select(TICKET_COLS, { count: "exact" });
  if (topic) query = query.eq("topic", topic);
  query = view === "closed" ? query.eq("status", "closed") : query.neq("status", "closed");
  if (term) {
    const { data: accounts } = await supabaseAdmin
      .from("app_accounts")
      .select("uid")
      .or(`phone.ilike.%${term}%,nickname.ilike.%${term}%`)
      .limit(50);
    const uids = (accounts ?? []).map((a) => a.uid).filter((uid) => /^[A-Za-z0-9_-]+$/.test(uid));
    const filters = [`ticket_no.ilike.%${term}%`, `uid.ilike.%${term}%`];
    if (uids.length > 0) filters.push(`uid.in.(${uids.join(",")})`);
    query = query.or(filters.join(","));
  }
  const { data, error, count } = await query.order("last_message_at", { ascending: false }).order("id", { ascending: false }).range(offset, offset + 49);
  if (error) throw new Error(error.message);
  const tickets = await attachAccounts(z.array(ticketRow).parse(data).map(toTicket));
  return { tickets, hasMore: offset + tickets.length < (count ?? 0), nextOffset: offset + tickets.length };
}

/** Closing or progressing never reopens a closed ticket. */
export async function setTicketStatus(ticketId: string, status: "in_progress" | "closed", adminUserId: string) {
  const patch =
    status === "closed"
      ? { status, closed_at: new Date().toISOString(), closed_by: adminUserId }
      : { status };
  const { data, error } = await supabaseAdmin
    .from("support_tickets")
    .update(patch)
    .eq("id", ticketId)
    .neq("status", "closed")
    .select("id");
  if (error) throw new Error(error.message);
  return (data ?? []).length > 0;
}

export async function supportCountRows() {
  const { data, error } = await supabaseAdmin.rpc("support_dashboard_counts");
  if (error) throw new Error(error.message);
  return z.object({ deposit: z.number(), withdraw: z.number(), members: z.number() }).parse(data);
}

/** Issues a one-time upload link for a validated image into the owner's private folder. */
export async function createImageUpload(owner: { uid: string } | "admin", type: SupportImageType) {
  const path = supportImagePath(owner, crypto.randomUUID(), type);
  const { data, error } = await supabaseAdmin.storage.from(SUPPORT_BUCKET).createSignedUploadUrl(path);
  if (error || !data) return { ok: false as const, error: "ছবি আপলোড শুরু করা যায়নি" };
  return { ok: true as const, path: data.path, token: data.token };
}
