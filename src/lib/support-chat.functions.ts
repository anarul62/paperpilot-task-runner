import { requireMigrationAdmin, requireMigrationUser } from "./migration-access";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { SUPPORT_TOPICS, resolveSupportConfig, supportConfigSchema } from "./support-config";
import {
  SUPPORT_IMAGE_MAX_BYTES,
  SUPPORT_IMAGE_TYPES,
  SUPPORT_MAX_IMAGES,
  ownsSupportImagePath,
  type SupportChatMessage,
  type SupportTicket,
} from "./support-tickets";

export type { SupportChatMessage, SupportTicket } from "./support-tickets";

const playerShape = { uid: z.string().max(40).optional() };
const beforeSchema = z.object({ createdAt: z.string().datetime({ offset: true }), id: z.string().uuid() });
const imagesShape = z.array(z.string().max(200)).max(SUPPORT_MAX_IMAGES).default([]);
const uploadShape = {
  contentType: z.enum(SUPPORT_IMAGE_TYPES),
  size: z.number().int().positive().max(SUPPORT_IMAGE_MAX_BYTES),
};
const messageShape = {
  text: z.string().max(2000).default(""),
  images: imagesShape,
};
const hasContent = (d: { text: string; images: string[] }) => d.text.trim().length > 0 || d.images.length > 0;

/** Member sends a message: it joins their active ticket, or opens a new one when none is active. */
export const sendSupportMessage = createServerFn({ method: "POST" })
  .middleware([requireMigrationUser])
  .inputValidator((d: unknown) =>
    z
      .object({ ...playerShape, ...messageShape, topic: z.enum(SUPPORT_TOPICS).optional() })
      .refine(hasContent)
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const uid = context.account.uid;
    if (!data.images.every((path) => ownsSupportImagePath({ uid }, path))) {
      return { ok: false as const, error: "ছবিটি গ্রহণ করা যায়নি" };
    }
    const { postSupportMessage } = await import("./support-tickets.server");
    const result = await postSupportMessage({
      uid,
      userId: context.userId,
      sender: "user",
      body: data.text.trim(),
      topic: data.topic ?? "",
      images: data.images,
    });
    if (!result.ok) return { ok: false as const, error: "মেসেজ পাঠানো যায়নি" };
    return result;
  });

/** Member fetches only their active ticket's conversation; closed tickets are never returned. */
export const getSupportMessages = createServerFn({ method: "POST" })
  .middleware([requireMigrationUser])
  .inputValidator((d: unknown) => z.object(playerShape).parse(d))
  .handler(async ({ context }) => {
    const { activeTicketFor, ticketMessages, markReadByUser } = await import("./support-tickets.server");
    const ticket = await activeTicketFor(context.account.uid);
    const uid = context.account.uid;
    if (!ticket) return { ok: true as const, uid, ticket: null, messages: [] as SupportChatMessage[], hasMore: false };
    const page = await ticketMessages(ticket.id);
    await markReadByUser(ticket.id);
    const active = await activeTicketFor(uid);
    if (active?.id !== ticket.id) return { ok: true as const, uid, ticket: null, messages: [] as SupportChatMessage[], hasMore: false };
    return { ok: true as const, uid, ticket, ...page };
  });

/** Member asks for a one-time upload link for one validated image. */
export const createSupportUpload = createServerFn({ method: "POST" })
  .middleware([requireMigrationUser])
  .inputValidator((d: unknown) => z.object({ ...playerShape, ...uploadShape }).parse(d))
  .handler(async ({ data, context }) => {
    const { createImageUpload } = await import("./support-tickets.server");
    return createImageUpload({ uid: context.account.uid }, data.contentType);
  });

/** Admin: active or closed tickets, searchable by ticket ID and member details. */
export const listSupportTickets = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z.object({ password: z.string(), view: z.enum(["active", "closed"]), search: z.string().max(80).default(""), offset: z.number().int().min(0).default(0), topic: z.enum(SUPPORT_TOPICS).optional() }).parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    const { listTickets, supportCountRows } = await import("./support-tickets.server");
    const [page, counts] = await Promise.all([listTickets(data.view, data.search, data.offset, data.topic ?? ""), supportCountRows()]);
    return { ...page, counts };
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

/** Admin: one ticket with its full history (also for closed tickets); member messages are marked read. */
export const getSupportTicket = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => z.object({ password: z.string(), ticketId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    const { ticketById, ticketMessages, markReadByAdmin } = await import("./support-tickets.server");
    const ticket: SupportTicket | null = await ticketById(data.ticketId);
    if (!ticket) return { ok: false as const };
    const page = await ticketMessages(ticket.id);
    await markReadByAdmin(ticket.id);
    return { ok: true as const, ticket, ...page };
  });

/** Admin replies inside an active ticket; a closed ticket never accepts new messages. */
export const sendSupportReply = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z.object({ password: z.string(), ticketId: z.string().uuid(), ...messageShape }).refine(hasContent).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    if (!data.images.every((path) => ownsSupportImagePath("admin", path))) {
      return { ok: false as const, error: "Image was not accepted" };
    }
    const { postSupportMessage } = await import("./support-tickets.server");
    const result = await postSupportMessage({
      uid: "",
      userId: context.userId,
      sender: "admin",
      body: data.text.trim(),
      topic: "",
      images: data.images,
      ticketId: data.ticketId,
    });
    if (!result.ok) return { ok: false as const, error: "This ticket is closed" };
    return result;
  });

/** Admin marks a ticket In Progress or closes it. */
export const setSupportTicketStatus = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z.object({ password: z.string(), ticketId: z.string().uuid(), status: z.enum(["in_progress", "closed"]) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    const { setTicketStatus } = await import("./support-tickets.server");
    const changed = await setTicketStatus(data.ticketId, data.status, context.userId);
    return { ok: changed };
  });

/** Admin asks for a one-time upload link for one validated image. */
export const createSupportAdminUpload = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => z.object({ password: z.string(), ...uploadShape }).parse(d))
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    const { createImageUpload } = await import("./support-tickets.server");
    return createImageUpload("admin", data.contentType);
  });

/** Older member messages are readable only while their own ticket is still active. */
export const getEarlierSupportMessages = createServerFn({ method: "POST" })
  .middleware([requireMigrationUser])
  .inputValidator((d: unknown) => z.object({ ticketId: z.string().uuid(), before: beforeSchema }).parse(d))
  .handler(async ({ data, context }) => {
    const { activeTicketFor, ticketMessages } = await import("./support-tickets.server");
    const active = await activeTicketFor(context.account.uid);
    if (active?.id !== data.ticketId) return { messages: [] as SupportChatMessage[], hasMore: false };
    const page = await ticketMessages(active.id, data.before);
    const current = await activeTicketFor(context.account.uid);
    return current?.id === active.id ? page : { messages: [] as SupportChatMessage[], hasMore: false };
  });

/** Admin may page through the retained history of an active or closed ticket. */
export const getEarlierSupportTicket = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => z.object({ password: z.string(), ticketId: z.string().uuid(), before: beforeSchema }).parse(d))
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    const { ticketMessages } = await import("./support-tickets.server");
    return ticketMessages(data.ticketId, data.before);
  });
