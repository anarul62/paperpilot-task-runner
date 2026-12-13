import { describe, expect, it } from "vitest";
import { HOME_CATEGORIES, resolveHomeCategories } from "./home-categories";

describe("home categories", () => {
  it("shows every category when nothing is configured", () => {
    expect(resolveHomeCategories(undefined).map((c) => c.key)).toEqual(HOME_CATEGORIES.map((c) => c.key));
  });

  it("hides a disabled category", () => {
    const keys = resolveHomeCategories({ crash: { off: true } }).map((c) => c.key);
    expect(keys).not.toContain("crash");
    expect(keys).toHaveLength(HOME_CATEGORIES.length - 1);
  });

  it("uses the admin image for a category", () => {
    const pg = resolveHomeCategories({ pg: { img: "/api/public/branding/abcdefgh-1.png" } }).find((c) => c.key === "pg");
    expect(pg?.img).toBe("/api/public/branding/abcdefgh-1.png");
  });
});
