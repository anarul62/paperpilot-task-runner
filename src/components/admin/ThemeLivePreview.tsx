import { useEffect, useRef, useState } from "react";
import { type WebsiteTheme, websiteThemeStyle } from "@/lib/website-theme";
import { applyWebsiteThemePreview } from "@/lib/website-theme-preview";
import { THEME_PAGES, type ThemePageId, resolvePageTheme, themePageForPath } from "@/lib/website-theme-pages";
import { admBtn, admInput } from "./AdminShell";

export function ThemeLivePreview({ theme, configuration = theme, section = "global" }: { theme: WebsiteTheme; configuration?: WebsiteTheme; section?: ThemePageId | "global" }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const [page, setPage] = useState("/home");
  useEffect(() => {
    const selected = THEME_PAGES.find((item) => item.id === section);
    if (selected) { setReady(false); setPage(selected.path); }
  }, [section]);
  const previewTheme = resolvePageTheme(configuration, section === "reward-popup" ? "reward-popup" : themePageForPath(page));
  useEffect(() => {
    const document = frame.current?.contentDocument;
    if (ready && document) applyWebsiteThemePreview(document, { ...previewTheme, authBackground: configuration.authBackground ?? "" });
  }, [previewTheme, ready, configuration.authBackground]);
  return <aside className="theme-preview-panel space-y-3">
    <h3 className="font-bold">Live Website Preview</h3><p className="text-xs opacity-75">Unsaved colors appear only here. This preview is view-only: no payments or messages can be submitted.</p>
    <div className="flex flex-wrap gap-1">{[["/home", "Home"], ["/deposit", "Deposit"], ["/withdrawal", "Withdrawal"], ["/support", "Support"]].map(([path, label]) => path ? <button key={path} type="button" className={`${admBtn} px-2 py-1 text-xs`} aria-pressed={page === path} onClick={() => { setReady(false); setPage(path); }}>{label}</button> : null)}</div>
    <label className="block text-xs">Preview Page<select aria-label="Preview Page" value={page} className={`${admInput} mt-1`} onChange={(event) => { setReady(false); setPage(event.target.value); }}>
      {THEME_PAGES.filter((item) => item.id !== "reward-popup").map((item) => <option key={item.id} value={item.path}>{item.label}</option>)}
    </select></label>
    <p className="text-xs">Private pages may show sign-in without a member session. {section === "reward-popup" ? "Reward popup colors are shown in the sample below; actual rewards still require sign-in." : ""}</p>
    <div className="theme-preview-phone"><iframe key={page} ref={frame} title="Live mobile website preview" sandbox="allow-same-origin" src={page} className="theme-preview-frame" onLoad={() => {
      const document = frame.current?.contentDocument;
      if (document) { applyWebsiteThemePreview(document, { ...previewTheme, authBackground: configuration.authBackground ?? "" }); setReady(true); }
    }} /></div>
    <div className="theme-swatch-demo" style={websiteThemeStyle(theme)}><div className="theme-demo-header">Header</div><div className="theme-demo-card"><span className="theme-demo-font">Font Color / Gradient</span><button type="button">Button</button></div>{theme.rewardAppearance ? <div className="p-3" style={{ background: `color-mix(in srgb, ${theme.rewardAppearance.backdrop} ${theme.rewardAppearance.opacity}%, transparent)` }}><div className="rounded p-2" style={{ background: theme.rewardAppearance.panel.colors[0] }}>Reward Popup <span className="rounded px-2 py-1" style={{ background: theme.rewardAppearance.countdownBackground, color: theme.rewardAppearance.countdownText }}>12 : 34 : 56</span></div></div> : null}<div className="theme-demo-footer">Footer</div></div>
  </aside>;
}
