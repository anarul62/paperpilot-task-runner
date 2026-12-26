import { z } from "zod";
import type { CSSProperties } from "react";

export const themePaintSchema = z.object({
  mode: z.enum(["solid", "two", "three"]),
  colors: z.tuple([z.string().regex(/^#[\da-f]{6}$/i), z.string().regex(/^#[\da-f]{6}$/i), z.string().regex(/^#[\da-f]{6}$/i)]),
  direction: z.number().int().min(0).max(360),
});
export const THEME_PARTS = [
  ["font", "Font Color / Gradient"], ["header", "Header Color / Gradient"],
  ["footer", "Footer Color / Gradient"], ["button", "Button Color / Gradient"],
  ["card", "Card Color / Gradient"], ["background", "Page Background"], ["border", "Border Color / Gradient"],
] as const;
export type ThemePart = typeof THEME_PARTS[number][0];
export type ThemePaint = z.infer<typeof themePaintSchema>;
export const themeColorsSchema = z.object({
  enabled: z.boolean(), presetId: z.string().regex(/^(default|sample-(0[1-9]|[12]\d|30))$/),
  font: themePaintSchema, header: themePaintSchema, footer: themePaintSchema,
  button: themePaintSchema, card: themePaintSchema, background: themePaintSchema, border: themePaintSchema,
  glow: z.number().int().min(0).max(30),
  buttonText: z.string().regex(/^#[\da-f]{6}$/i),
  rewardAppearance: z.object({
    backdrop: z.string().regex(/^#[\da-f]{6}$/i), opacity: z.number().int().min(0).max(100),
    panel: themePaintSchema, countdownBackground: z.string().regex(/^#[\da-f]{6}$/i), countdownText: z.string().regex(/^#[\da-f]{6}$/i),
  }).optional(),
});
export const themePageIdSchema = z.enum([
  "home", "game-center", "account", "my-account", "invite-friends", "deposit-record", "withdrawal-record", "betting-record", "account-record", "profit-loss", "security-center", "change-password", "internal-message", "my-cards", "reward-center", "reward-popup", "deposit", "withdrawal", "login", "register", "forgot-password", "support", "promotion", "vip", "rescue-fund", "claim-offer", "temu-coupon", "send-money", "agent-record", "agent-charge-payment",
]);
export const pageThemeSettingSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("inherit") }), z.object({ mode: z.literal("default") }),
  z.object({ mode: z.literal("custom"), theme: themeColorsSchema }),
]);
export const authBackgroundSchema = z.string().max(400).refine((value) => value === "" || /^https:\/\//i.test(value) || /^\/api\/public\/branding\/[^/]+$/.test(value), "Use an HTTPS image URL or an uploaded website image");
export const websiteThemeSchema = themeColorsSchema.extend({ authBackground: authBackgroundSchema.optional(), pages: z.partialRecord(themePageIdSchema, pageThemeSettingSchema).optional() });
export type WebsiteTheme = z.infer<typeof websiteThemeSchema>;
export const themeSnapshotSchema = z.object({ theme: websiteThemeSchema, version: z.number().int().nonnegative() });
export const solidPaint = (color: string): ThemePaint => ({ mode: "solid", colors: [color, color, color], direction: 90 });
export const gradientPaint = (first: string, second: string, third?: string, direction = 135): ThemePaint => ({ mode: third ? "three" : "two", colors: [first, second, third ?? second], direction });
export const DEFAULT_WEBSITE_THEME: WebsiteTheme = {
  enabled: false, presetId: "default", font: solidPaint("#f5faf5"), header: gradientPaint("#2b124e", "#130c24", undefined, 180),
  footer: gradientPaint("#28104a", "#101020"), button: gradientPaint("#f2cc51", "#e4a52b", undefined, 180),
  card: gradientPaint("#2c1354", "#180d2a"), background: gradientPaint("#100b1a", "#170c24", undefined, 180),
  border: gradientPaint("#a73cee", "#199be9"), glow: 12, buttonText: "#221319",
};
export function paintCss(paint: ThemePaint) {
  if (paint.mode === "solid") return paint.colors[0];
  const colors = paint.mode === "two" ? paint.colors.slice(0, 2) : paint.colors;
  return `linear-gradient(${paint.direction}deg, ${colors.join(", ")})`;
}
/** Values accepted here are validated, never raw CSS or URLs. */
export function websiteThemeStyle(theme: WebsiteTheme): CSSProperties {
  const values: Record<string, string> = {};
  for (const [part] of THEME_PARTS) {
    values[`--wt-${part}`] = paintCss(theme[part]);
    values[`--wt-${part}-solid`] = theme[part].colors[0];
  }
  const text = theme.font.colors[0]; const bg = theme.background.colors[0]; const card = theme.card.colors[0];
  Object.assign(values, {
    "--wt-glow": `${theme.glow}px`, "--wt-button-text": theme.buttonText,
    "--background": bg, "--foreground": text, "--card": card, "--card-foreground": text,
    "--popover": card, "--popover-foreground": text, "--secondary": card, "--secondary-foreground": text,
    "--muted": card, "--muted-foreground": text, "--accent": theme.button.colors[0], "--accent-foreground": theme.buttonText,
    "--primary": theme.button.colors[0], "--primary-foreground": theme.buttonText, "--border": theme.border.colors[0], "--input": theme.border.colors[0], "--ring": theme.border.colors[0],
    "--home-bg": bg, "--home-surface": card, "--home-surface-2": theme.card.colors[1], "--home-muted": text,
    "--home-gold": theme.button.colors[0], "--home-neon": theme.border.colors[0], "--home-blue": theme.border.colors[1], "--home-cyan": theme.border.colors[2], "--home-hot": theme.button.colors[1],
    "--auth-bg": bg, "--auth-panel": card, "--auth-line": theme.border.colors[0], "--auth-gold": theme.button.colors[0],
    "--dep-bg": bg, "--dep-card": card, "--dep-text": text, "--dep-muted": text, "--dep-border": theme.border.colors[0], "--dep-red": theme.button.colors[0], "--dep-teal": theme.button.colors[0],
    "--support-bg": bg, "--support-panel": card, "--support-ink": text, "--support-muted": text, "--support-line": theme.border.colors[0], "--support-blue": theme.button.colors[0], "--support-on-blue": theme.buttonText,
    "--rec-head": theme.header.colors[0], "--rec-gold": theme.button.colors[0], "--wr-bg": bg, "--wr-filter": card, "--wr-header": theme.header.colors[0],
  });
  if (theme.rewardAppearance) Object.assign(values, {
    "--wt-reward-backdrop": theme.rewardAppearance.backdrop, "--wt-reward-opacity": `${theme.rewardAppearance.opacity}%`,
    "--wt-reward-panel": paintCss(theme.rewardAppearance.panel), "--wt-countdown-bg": theme.rewardAppearance.countdownBackground, "--wt-countdown-text": theme.rewardAppearance.countdownText,
  });
  return values;
}
export function decodeThemeSnapshot(input: unknown) {
  const parsed = themeSnapshotSchema.safeParse(input);
  return parsed.success ? parsed.data : { theme: DEFAULT_WEBSITE_THEME, version: 0 };
}
