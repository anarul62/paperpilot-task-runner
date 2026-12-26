import { createContext, useContext, type ReactNode } from "react";
import { DEFAULT_WEBSITE_THEME, websiteThemeStyle, type WebsiteTheme } from "@/lib/website-theme";
import { resolvePageTheme } from "@/lib/website-theme-pages";
import { ORIGINAL_THEME_TOKENS } from "@/lib/website-theme-original";

export const WebsiteThemeContext = createContext<WebsiteTheme>(DEFAULT_WEBSITE_THEME);
/** Reward portals keep their own palette independently of the page underneath. */
export function RewardThemeScope({ children }: { children: ReactNode }) {
  const configuration = useContext(WebsiteThemeContext);
  const theme = resolvePageTheme(configuration, "reward-popup");
  return <div className={theme.enabled ? "website-theme reward-theme-scope" : "website-theme-default"} data-theme-original={!theme.enabled ? "true" : undefined} data-font-gradient={theme.enabled && theme.font.mode !== "solid" ? "true" : "false"} data-reward-appearance={theme.enabled && theme.rewardAppearance ? "custom" : undefined} style={theme.enabled ? websiteThemeStyle(theme) : ORIGINAL_THEME_TOKENS}>{children}</div>;
}
