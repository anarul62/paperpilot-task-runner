import { useEffect, type ReactNode } from "react";
import { useLocation } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { getWebsiteTheme } from "@/lib/website-theme.functions";
import { resolvePageTheme, themePageForPath } from "@/lib/website-theme-pages";
import { WebsiteThemeContext } from "./WebsiteThemeContext";
import { DEFAULT_WEBSITE_THEME, websiteThemeStyle, type WebsiteTheme } from "@/lib/website-theme";

export function WebsiteTheme({ children, initial }: { children: ReactNode; initial: { theme: WebsiteTheme; version: number } }) {
  const location = useLocation();
  const load = useServerFn(getWebsiteTheme);
  const query = useQuery({ queryKey: ["website-theme"], queryFn: () => load(), initialData: initial, staleTime: 0, refetchInterval: 60_000 });
  const theme = resolvePageTheme(query.data.theme, themePageForPath(location.pathname));
  // Never let member-site styling change the administrative palette.
  const active = theme.enabled && !location.pathname.startsWith("/jdckkenffiejdnekcneei");
  // Mirror tokens for body-portalled dialogs; cleanup preserves the original defaults.
  useEffect(() => {
    if (!active) return;
    const root = document.documentElement;
    const values = Object.entries(websiteThemeStyle(theme));
    const old = values.map(([key]) => [key, root.style.getPropertyValue(key)]);
    for (const [key, value] of values) if (typeof value === "string") root.style.setProperty(key, value);
    root.setAttribute("data-website-theme-active", "true");
    if (theme.font.mode !== "solid") root.setAttribute("data-font-gradient", "true");
    return () => {
      for (const [key, value] of old) if (key) { if (value) root.style.setProperty(key, value); else root.style.removeProperty(key); }
      root.removeAttribute("data-website-theme-active"); root.removeAttribute("data-font-gradient");
    };
  }, [active, theme]);
  return <WebsiteThemeContext.Provider value={location.pathname.startsWith("/jdckkenffiejdnekcneei") ? DEFAULT_WEBSITE_THEME : query.data.theme}><div className={active ? "website-theme" : "website-theme-default"} data-website-theme={active ? theme.presetId : "default"} data-font-gradient={active && theme.font.mode !== "solid" ? "true" : undefined} style={active ? websiteThemeStyle(theme) : undefined}>{children}</div></WebsiteThemeContext.Provider>;
}
