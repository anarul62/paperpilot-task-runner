import { describe, expect, it } from "vitest";
import { THEME_PAGES, themePageForPath, resolvePageTheme } from "./website-theme-pages";
import { WEBSITE_THEME_PRESETS } from "./website-theme-presets";
import { DEFAULT_WEBSITE_THEME, decodeThemeSnapshot, gradientPaint, paintCss, websiteThemeSchema, websiteThemeStyle } from "./website-theme";

describe("owner website theme rules", () => {
  it("accepts only a safe shared login/register image and retains it in saved snapshots", () => {
    const theme = { ...DEFAULT_WEBSITE_THEME, authBackground: "https://images.example/auth.webp" };
    expect(decodeThemeSnapshot({ theme, version: 3 }).theme.authBackground).toBe(theme.authBackground);
    for (const authBackground of ["javascript:alert(1)", "data:image/svg+xml,test", "//unsafe.example/image", "/api/public/branding/../private"]) expect(websiteThemeSchema.safeParse({ ...theme, authBackground }).success).toBe(false);
    expect(websiteThemeSchema.safeParse({ ...theme, authBackground: "/api/public/branding/owned.webp" }).success).toBe(true);
    expect(websiteThemeSchema.safeParse({ ...theme, authBackground: "" }).success).toBe(true);
  });
  it("keeps exactly thirty independently selectable original references", () => {
    expect(WEBSITE_THEME_PRESETS).toHaveLength(30);
    expect(new Set(WEBSITE_THEME_PRESETS.map((preset) => preset.id)).size).toBe(30);
    expect(new Set(WEBSITE_THEME_PRESETS.map((preset) => preset.image)).size).toBe(30);
    for (const preset of WEBSITE_THEME_PRESETS) expect(websiteThemeSchema.safeParse(preset.theme).success).toBe(true);
    expect(WEBSITE_THEME_PRESETS.map((preset) => preset.id)).toEqual(Array.from({ length: 30 }, (_, i) => `sample-${String(i + 1).padStart(2, "0")}`));
  });
  it("uses the chosen two or three colors in the chosen direction", () => {
    expect(paintCss(gradientPaint("#112233", "#445566", undefined, 45))).toBe("linear-gradient(45deg, #112233, #445566)");
    expect(paintCss(gradientPaint("#112233", "#445566", "#778899", 270))).toBe("linear-gradient(270deg, #112233, #445566, #778899)");
  });
  it("restores original styling by disabling overrides, not deleting artwork or settings", () => {
    expect(DEFAULT_WEBSITE_THEME.enabled).toBe(false);
    expect(decodeThemeSnapshot({ theme: {}, version: 0 }).theme).toEqual(DEFAULT_WEBSITE_THEME);
  });
  it("rejects unsafe CSS, missing colors and out-of-range controls", () => {
    expect(websiteThemeSchema.safeParse({ ...DEFAULT_WEBSITE_THEME, background: { ...DEFAULT_WEBSITE_THEME.background, colors: ["url(https://bad.example)", "#ffffff", "#ffffff"] } }).success).toBe(false);
    expect(websiteThemeSchema.safeParse({ ...DEFAULT_WEBSITE_THEME, glow: 31 }).success).toBe(false);
    expect(websiteThemeSchema.safeParse({ ...DEFAULT_WEBSITE_THEME, font: { ...DEFAULT_WEBSITE_THEME.font, direction: -1 } }).success).toBe(false);
  });
  it("does not change the admin palette or expose any keys in theme styles", () => {
    const style = websiteThemeStyle(DEFAULT_WEBSITE_THEME);
    expect(Object.keys(style).some((key) => key.startsWith("--adm"))).toBe(false);
    expect(style).toHaveProperty("--wt-button-text", "#221319");
  });
});

describe("page-specific theme modes", () => {
  const global = WEBSITE_THEME_PRESETS[0]?.theme;
  const custom = WEBSITE_THEME_PRESETS[1]?.theme;
  if (!global || !custom) throw new Error("Missing reference themes");
  it("inherits global colors when no section override exists", () => {
    for (const page of THEME_PAGES) expect(resolvePageTheme(global, page.id)).toEqual(global);
  });
  it("original default stays locked when global colors change", () => {
    for (const preset of WEBSITE_THEME_PRESETS) {
      const settings = { ...preset.theme, pages: { deposit: { mode: "default" } } };
      const parsed = websiteThemeSchema.parse(settings);
      expect(resolvePageTheme(parsed, "deposit")).toEqual(DEFAULT_WEBSITE_THEME);
      expect(resolvePageTheme(parsed, "withdrawal").presetId).toBe(preset.id);
    }
  });
  it("custom colors apply only to the chosen section, including reward popup", () => {
    for (const page of THEME_PAGES) {
      const parsed = websiteThemeSchema.parse({ ...global, pages: { [page.id]: { mode: "custom", theme: custom } } });
      expect(resolvePageTheme(parsed, page.id).header).toEqual(custom.header);
      for (const other of THEME_PAGES.filter((item) => item.id !== page.id)) expect(resolvePageTheme(parsed, other.id).header).toEqual(global.header);
    }
  });
  it("maps the requested URLs and route aliases without treating popup as a page", () => {
    for (const page of THEME_PAGES.filter((item) => item.id !== "reward-popup")) expect(themePageForPath(page.path)).toBe(page.id);
    expect(themePageForPath("/")).toBe("home");
    expect(themePageForPath("/signup")).toBe("register");
    expect(themePageForPath("/game/test")).toBe("game-center");
    expect(themePageForPath("/deposit-record")).toBe("deposit-record");
    expect(themePageForPath("/jdckkenffiejdnekcneei")).toBeUndefined();
  });
  it("retains old saved themes and rejects incomplete or unsafe custom settings", () => {
    expect(decodeThemeSnapshot({ theme: global, version: 7 }).theme).toEqual(global);
    expect(websiteThemeSchema.safeParse({ ...global, pages: { deposit: { mode: "custom" } } }).success).toBe(false);
    expect(websiteThemeSchema.safeParse({ ...global, pages: { deposit: { mode: "custom", theme: { ...custom, buttonText: "url(secret)" } } } }).success).toBe(false);
    expect(websiteThemeSchema.safeParse({ ...global, rewardAppearance: { backdrop: "#000000", opacity: 101, panel: custom.card, countdownBackground: "#ffffff", countdownText: "#000000" } }).success).toBe(false);
  });
});
