import { EMPTY_PROMOTION_MESSAGE, promotionMessageSchema, type PromotionMessage } from "./promotion-message";
export async function assertPromotionPermission(userId: string) {
  const { getAdminUserById } = await import("./admin-users.server");
  const admin = await getAdminUserById(userId);
  if (admin && (!admin.active || !admin.permissions.includes("website"))) throw new Error("Unauthorized");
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
