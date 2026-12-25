import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireMigrationAdmin } from "./migration-access";
import { promotionMessageSchema, promotionAnnouncementsSchema } from "./promotion-message";

export const getMemberPromotionMessage = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data, error } = await context.supabase.from("promotion_announcements").select("id,enabled,title,image_url,destination,target_uid,show_login,show_event,position").order("position").order("id").limit(30);
  if (error) throw new Error("Promotion message could not be loaded");
  return promotionAnnouncementsSchema.parse(data ?? []);
});
export const getAdminPromotionAnnouncements = createServerFn({ method: "POST" }).middleware([requireMigrationAdmin]).inputValidator((input: unknown) => z.object({ password: z.string() }).parse(input)).handler(async ({ context }) => {
  const { assertPromotionPermission, readPromotionAnnouncements } = await import("./promotion-message.server");
  await assertPromotionPermission(context.userId);
  return readPromotionAnnouncements();
});
export const savePromotionAnnouncements = createServerFn({ method: "POST" }).middleware([requireMigrationAdmin]).inputValidator((input: unknown) => z.object({ password: z.string(), messages: promotionAnnouncementsSchema }).parse(input)).handler(async ({ data, context }) => {
  const { assertPromotionPermission, writePromotionAnnouncements } = await import("./promotion-message.server");
  await assertPromotionPermission(context.userId);
  return writePromotionAnnouncements(data.messages);
});
export const getAdminPromotionMessage = createServerFn({ method: "POST" }).middleware([requireMigrationAdmin]).inputValidator((input: unknown) => z.object({ password: z.string() }).parse(input)).handler(async ({ context }) => {
  const { assertPromotionPermission, readPromotionMessage } = await import("./promotion-message.server");
  await assertPromotionPermission(context.userId);
  return readPromotionMessage();
});
export const savePromotionMessage = createServerFn({ method: "POST" }).middleware([requireMigrationAdmin]).inputValidator((input: unknown) => z.object({ password: z.string(), message: promotionMessageSchema }).parse(input)).handler(async ({ data, context }) => {
  const { assertPromotionPermission, writePromotionMessage } = await import("./promotion-message.server");
  await assertPromotionPermission(context.userId);
  return writePromotionMessage(data.message);
});
