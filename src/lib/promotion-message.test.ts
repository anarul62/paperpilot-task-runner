import { describe, expect, it } from "vitest";
import { canShowPromotion, promotionMessageSchema, selectFeaturedGames } from "./promotion-message";
const message = { enabled: true, title: "Notice", image_url: "https://example.com/image.png", destination: "" };
describe("promotion rules", () => {
  it("shows only an enabled image to a signed-in member once per login", () => { expect(canShowPromotion(message, true, false)).toBe(true); expect(canShowPromotion(message, false, false)).toBe(false); expect(canShowPromotion(message, true, true)).toBe(false); });
  it("does not show disabled or missing artwork", () => { expect(canShowPromotion({ ...message, enabled: false }, true, false)).toBe(false); expect(canShowPromotion({ ...message, image_url: "" }, true, false)).toBe(false); });
  it("allows image-only notices and existing destinations, not external or admin pages", () => { expect(promotionMessageSchema.safeParse(message).success).toBe(true); expect(promotionMessageSchema.safeParse({ ...message, destination: "/deposit" }).success).toBe(true); expect(promotionMessageSchema.safeParse({ ...message, destination: "https://example.com" }).success).toBe(false); expect(promotionMessageSchema.safeParse({ ...message, destination: "/jdckkenffiejdnekcneei" }).success).toBe(false); });
  it("requires an image before enabling", () => { expect(promotionMessageSchema.safeParse({ ...message, image_url: "" }).success).toBe(false); });
  it("fills Featured from existing games, prioritizing hot games without inventing entries", () => { const games = [{ hot: false, name: "Existing" }, { hot: true, name: "Hot" }]; expect(selectFeaturedGames(games)).toEqual([games[1], games[0]]); expect(selectFeaturedGames([])).toEqual([]); expect(selectFeaturedGames(Array.from({ length: 12 }, () => ({ hot: false })))).toHaveLength(9); });
});
