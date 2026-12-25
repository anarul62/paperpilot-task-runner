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
export function canShowPromotion(message: PromotionMessage, signedIn: boolean, seen: boolean) {
  return signedIn && message.enabled && Boolean(message.image_url) && !seen;
}
export function selectFeaturedGames<T extends { hot: boolean }>(games: T[]): T[] {
  return [...games.filter((game) => game.hot), ...games.filter((game) => !game.hot)].slice(0, 9);
}
