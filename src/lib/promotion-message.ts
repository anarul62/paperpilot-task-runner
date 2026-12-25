import { z } from "zod";
import { websiteImageUrl } from "./website-settings-schema";

const MEMBER_PATHS = ["/home", "/promotion", "/deposit", "/withdrawal", "/invite-friends", "/claim-offer", "/account", "/reward-center"];
export const promotionMessageSchema = z.object({
  enabled: z.boolean(),
  title: z.string().trim().max(100),
  image_url: websiteImageUrl,
  destination: z.string().trim().refine((path) => path === "" || MEMBER_PATHS.includes(path), "Choose an existing member page path"),
}).refine((value) => !value.enabled || value.image_url !== "", "Add an image before enabling the popup");
export type PromotionMessage = z.infer<typeof promotionMessageSchema>;
export const EMPTY_PROMOTION_MESSAGE: PromotionMessage = { enabled: false, title: "", image_url: "", destination: "" };
export const promotionAnnouncementSchema = promotionMessageSchema.safeExtend({
  id: z.string().min(1).max(80),
  target_uid: z.string().trim().regex(/^$|^\d{5,9}$/, "Use a 5–9 digit member UID"),
  show_login: z.boolean(),
  show_event: z.boolean(),
  position: z.number().int().min(0).max(30),
});
export const promotionAnnouncementsSchema = z.array(promotionAnnouncementSchema).max(30).refine((items) => new Set(items.map((item) => item.id)).size === items.length, "Duplicate popup IDs");
export type PromotionAnnouncement = z.infer<typeof promotionAnnouncementSchema>;
export function visiblePromotions(items: PromotionAnnouncement[], uid: string, trigger: "login" | "event") {
  return items.filter((item) => item.enabled && item.image_url && (!item.target_uid || item.target_uid === uid) && (trigger === "login" ? item.show_login : item.show_event));
}
export function canShowPromotion(message: PromotionMessage, signedIn: boolean, seen: boolean) {
  return signedIn && message.enabled && Boolean(message.image_url) && !seen;
}
export function selectFeaturedGames<T extends { hot: boolean }>(games: T[]): T[] {
  return [...games.filter((game) => game.hot), ...games.filter((game) => !game.hot)].slice(0, 9);
}
