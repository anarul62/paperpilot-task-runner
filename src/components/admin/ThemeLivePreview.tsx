import { useEffect, useRef, useState } from "react";
import { type WebsiteTheme, websiteThemeStyle } from "@/lib/website-theme";
import { applyWebsiteThemePreview } from "@/lib/website-theme-preview";
import { admBtn } from "./AdminShell";

export function ThemeLivePreview({ theme }: { theme: WebsiteTheme }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const [page, setPage] = useState("/home");
  useEffect(() => {
    const document = frame.current?.contentDocument;
    if (ready && document) applyWebsiteThemePreview(document, theme);
  }, [theme, ready]);
  return <aside className="theme-preview-panel space-y-3">
    <h3 className="font-bold">Live Website Preview</h3><p className="text-xs opacity-75">Unsaved colors appear only here. This preview is view-only: no payments or messages can be submitted.</p>
    <div className="flex flex-wrap gap-1">{[["/home", "Home"], ["/deposit", "Deposit"], ["/withdrawal", "Withdrawal"], ["/support", "Support"]].map(([path, label]) => path ? <button key={path} type="button" className={`${admBtn} px-2 py-1 text-xs`} aria-pressed={page === path} onClick={() => { setReady(false); setPage(path); }}>{label}</button> : null)}</div>
    <div className="theme-preview-phone"><iframe key={page} ref={frame} title="Live mobile website preview" sandbox="allow-same-origin" src={page} className="theme-preview-frame" onLoad={() => {
      const document = frame.current?.contentDocument;
      if (document) { applyWebsiteThemePreview(document, theme); setReady(true); }
    }} /></div>
    <div className="theme-swatch-demo" style={websiteThemeStyle(theme)}><div className="theme-demo-header">Header</div><div className="theme-demo-card"><span className="theme-demo-font">Font Color / Gradient</span><button type="button">Button</button></div><div className="theme-demo-footer">Footer</div></div>
  </aside>;
}
