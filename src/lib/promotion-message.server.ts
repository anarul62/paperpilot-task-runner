import { EMPTY_PROMOTION_MESSAGE, promotionMessageSchema, promotionAnnouncementsSchema, type PromotionMessage, type PromotionAnnouncement } from "./promotion-message";
export async function assertPromotionPermission(userId: string) {
  const { getAdminUserById } = await import("./admin-users.server");
  const admin = await getAdminUserById(userId);
  if (admin && (!admin.active || !admin.permissions.includes("website"))) throw new Error("Unauthorized");
}
export async function readPromotionAnnouncements() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("promotion_announcements").select("id,enabled,title,image_url,destination,target_uid,show_login,show_event,position").order("position").order("id").limit(30);
  if (error) throw new Error("Promotion messages could not be loaded");
  return promotionAnnouncementsSchema.parse(data ?? []);
}
export async function writePromotionAnnouncements(items: PromotionAnnouncement[]) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.rpc("save_promotion_announcements", { items });
  if (error) throw new Error(error.message.includes("Member UID not found") ? "Member UID not found. Check the UID and save again." : "Promotion messages could not be saved");
  return items;
}
export async function readPromotionMessage() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("promotion_message_settings").select("enabled,title,image_url,destination").eq("id", "default").maybeSingle();
  if (error) throw new Error("Promotion message could not be loaded");
  return promotionMessageSchema.parse(data ?? EMPTY_PROMOTION_MESSAGE);
}
export async function writePromotionMessage(message: PromotionMessage) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from("promotion_message_settings").upsert({ id: "default", ...message, updated_at: new Date().toISOString() });
  if (error) throw new Error("Promotion message could not be saved");
  return message;
}
