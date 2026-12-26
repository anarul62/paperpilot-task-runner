import { paintCss, websiteThemeStyle, type WebsiteTheme } from "./website-theme";
import authBg from "@/assets/auth-owner-background.png.asset.json";

/** Only a read-only, same-origin preview document is passed here. */
export function applyWebsiteThemePreview(document: Document, theme: WebsiteTheme) {
  const root = document.documentElement;
  const image = document.querySelector<HTMLImageElement>('[data-testid="auth-background"]');
  if (image) image.src = theme.authBackground || authBg.url;
  const wrapper = document.querySelector<HTMLDivElement>("div[data-website-theme]");
  const style = websiteThemeStyle(theme);
  // Remove the saved wrapper theme so Reset Default really shows the original site.
  if (wrapper) {
    wrapper.removeAttribute("style");
    wrapper.className = theme.enabled ? "website-theme" : "website-theme-default";
    wrapper.setAttribute("data-website-theme", theme.enabled ? theme.presetId : "default");
  }
  for (const [key, value] of Object.entries(style)) {
    if (theme.enabled && typeof value === "string") root.style.setProperty(key, value);
    else root.style.removeProperty(key);
  }
  if (theme.enabled) {
    root.setAttribute("data-website-theme-active", "true");
    document.body.style.background = paintCss(theme.background);
  } else {
    root.removeAttribute("data-website-theme-active");
    document.body.style.removeProperty("background");
  }
  if (theme.enabled && theme.font.mode !== "solid") root.setAttribute("data-font-gradient", "true");
  else root.removeAttribute("data-font-gradient");
}
