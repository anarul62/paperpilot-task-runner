import { describe, expect, it } from "vitest";
import { websiteCategoryOverrides } from "./website-settings-schema";

describe("website settings category overrides", () => {
  it("allows saving language, logo and banners without category overrides", () => {
    expect(websiteCategoryOverrides.parse({})).toEqual({});
  });
  it("allows changing one category without requiring every other category", () => {
    const change = { hot: { off: true, img: "/api/public/branding/owner-image.png" } };
    expect(websiteCategoryOverrides.parse(change)).toEqual(change);
  });
  it("rejects unknown categories and unsafe image links", () => {
    expect(websiteCategoryOverrides.safeParse({ unknown: { off: true } }).success).toBe(false);
    expect(websiteCategoryOverrides.safeParse({ hot: { img: "javascript:alert(1)" } }).success).toBe(false);
  });
});