import { useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/lib/i18n/toast";
import { adminPass } from "@/lib/admin-data";
import { THEME_PAGES, resolvePageTheme, type ThemePageId } from "@/lib/website-theme-pages";
import { DEFAULT_WEBSITE_THEME, type WebsiteTheme } from "@/lib/website-theme";
import { WEBSITE_THEME_PRESETS } from "@/lib/website-theme-presets";
import { getWebsiteTheme, saveWebsiteTheme } from "@/lib/website-theme.functions";
import { RewardAppearanceEditor } from "./RewardAppearanceEditor";
import { ThemePaintEditor } from "./ThemePaintEditor";
import { ThemeLivePreview } from "./ThemeLivePreview";
import { AdminCard, admBtn, admInput } from "./AdminShell";
import { AuthBackgroundEditor } from "./AuthBackgroundEditor";

export function AdminWebsiteColors() {
  const load = useServerFn(getWebsiteTheme); const save = useServerFn(saveWebsiteTheme);
  const client = useQueryClient(); const router = useRouter();
  const query = useQuery({ queryKey: ["website-theme"], queryFn: () => load(), retry: false });
  const [draft, setDraft] = useState<WebsiteTheme | null>(null);
  const [section, setSection] = useState<ThemePageId | "global">("global");
  const [editing, setEditing] = useState(false);
  const [status, setStatus] = useState("");
  const theme = draft ?? query.data?.theme ?? DEFAULT_WEBSITE_THEME;
  const displayedTheme = resolvePageTheme(theme, section === "global" ? undefined : section);
  const mode = section === "global" ? "inherit" : theme.pages?.[section]?.mode ?? "inherit";
  const setSectionTheme = (next: WebsiteTheme) => {
    if (section === "global") setDraft({ ...next, ...(theme.authBackground !== undefined ? { authBackground: theme.authBackground } : {}), ...(theme.pages ? { pages: theme.pages } : {}) });
    else { const { pages: _pages, ...colors } = next; setDraft({ ...theme, pages: { ...theme.pages, [section]: { mode: "custom", theme: { ...colors, enabled: true } } } }); }
  };
  const setMode = (next: "inherit" | "default" | "custom") => {
    if (section === "global") return;
    if (next === "custom") setSectionTheme({ ...displayedTheme, enabled: true });
    else setDraft({ ...theme, pages: { ...theme.pages, [section]: { mode: next } } });
    setEditing(next === "custom"); setStatus("Unsaved section settings — select Save Changes to apply.");
  };
  const mutation = useMutation({ mutationFn: () => save({ data: { password: adminPass(), theme, version: query.data?.version ?? 0 } }),
    onSuccess: async (saved) => { client.setQueryData(["website-theme"], saved); setDraft(null); setStatus("Changes saved. Website colors are live."); await client.invalidateQueries({ queryKey: ["website-theme"] }); await router.invalidate(); toast.success("Website colors saved"); },
    onError: (error) => { setStatus(error.message); toast.error(error.message); },
  });
  const choose = (next: WebsiteTheme, customize: boolean) => { setSectionTheme(structuredClone(next)); setEditing(customize); setStatus("Unsaved preview — select Save Changes to apply to the website."); };
  return <AdminCard title="Color Change / Theme & Colors">
    <p className="text-sm">30 original reference samples. Select a sample or customize its colors; your existing artwork and features are preserved.</p>
    {query.isPending ? <p role="status" className="mt-4">Loading website colors…</p> : query.isError ? <div className="mt-3"><p role="alert">{query.error.message}</p><button type="button" className={admBtn} onClick={() => query.refetch().catch(() => undefined)}>Reload saved settings</button></div> : <div className="theme-editor-layout mt-4">
      <div className="min-w-0 space-y-4">
        <AuthBackgroundEditor value={theme.authBackground ?? ""} disabled={mutation.isPending} onChange={(authBackground) => { setDraft({ ...theme, authBackground }); setStatus("Unsaved login/register image — select Save Changes to apply."); }} />
        <div className="theme-editor-actions"><span className="text-xs font-bold">Selected: {displayedTheme.enabled ? WEBSITE_THEME_PRESETS.find((preset) => preset.id === displayedTheme.presetId)?.name : "Original Default"}</span>
          <div className="flex flex-wrap gap-2"><button type="button" className={admBtn} disabled={mutation.isPending || !draft} onClick={() => mutation.mutate()}>{mutation.isPending ? "Saving…" : "Save Changes"}</button><button type="button" className={admBtn} disabled={mutation.isPending} onClick={() => { if (section === "global") choose(DEFAULT_WEBSITE_THEME, false); else setMode("default"); }}>Reset Default</button><button type="button" className={admBtn} disabled={mutation.isPending || !draft} onClick={() => { setDraft(null); setStatus("Unsaved changes discarded."); }}>Discard Changes</button></div>
        </div>
        <section className="rounded-xl border border-adm-border p-3 space-y-3">
          <label className="block text-sm font-bold">Section / Page<select aria-label="Section / Page" className={`${admInput} mt-2`} value={section} disabled={mutation.isPending} onChange={(event) => {
            const value = event.target.value; const page = THEME_PAGES.find((item) => item.id === value);
            setSection(page?.id ?? "global"); setEditing(Boolean(page && theme.pages?.[page.id]?.mode === "custom"));
          }}><option value="global">Global — All Pages</option>{THEME_PAGES.map((page) => <option key={page.id} value={page.id}>{page.label}</option>)}</select></label>
          {section !== "global" ? <><label className="block text-sm">Section Mode<select aria-label="Section Mode" className={`${admInput} mt-2`} value={mode} disabled={mutation.isPending} onChange={(event) => {
            const value = event.target.value; if (value === "inherit" || value === "default" || value === "custom") setMode(value);
          }}><option value="inherit">Inherit Global Theme</option><option value="default">Original Default</option><option value="custom">Custom Color</option></select></label><p className="text-xs">Original Default keeps only this page’s original colors. Custom Color changes only this section. Other pages and saved settings stay unchanged.</p></> : null}
        </section>
        <p role="status" className="text-xs">{status || "Choose one of the 30 samples below. Reset Default is previewed first and needs Save Changes."}</p>
        {editing ? <section className="space-y-3"><h3 className="text-base font-bold">Customize Selected Theme</h3><ThemePaintEditor theme={displayedTheme} onChange={setSectionTheme} disabled={mutation.isPending} />{section === "reward-popup" || section === "global" ? <RewardAppearanceEditor theme={displayedTheme} onChange={setSectionTheme} disabled={mutation.isPending} /> : null}<button type="button" className={admBtn} onClick={() => setEditing(false)}>Back to samples</button></section> : null}
        <div className="theme-preset-grid">{WEBSITE_THEME_PRESETS.map((preset, index) => <article key={preset.id} className={`theme-preset-card ${displayedTheme.enabled && displayedTheme.presetId === preset.id ? "theme-preset-selected" : ""}`}>
          <button type="button" aria-label={`Select sample ${index + 1}: ${preset.name}`} aria-pressed={displayedTheme.enabled && displayedTheme.presetId === preset.id} disabled={mutation.isPending} className="theme-preset-select" onClick={() => choose(preset.theme, false)}>
            <span className="theme-preset-name">{index + 1}. {preset.name}</span><img src={preset.image} alt={`Original sample ${index + 1}: ${preset.name}`} width={230} height={386} loading="lazy" /></button>
          <button type="button" className={`${admBtn} theme-preset-customize mt-2 w-full px-2 py-2 text-xs`} disabled={mutation.isPending} aria-label={`Customize sample ${index + 1}: ${preset.name}`} onClick={() => choose(displayedTheme.enabled && displayedTheme.presetId === preset.id ? displayedTheme : preset.theme, true)}>Customize</button>
        </article>)}</div>
      </div><ThemeLivePreview theme={displayedTheme} configuration={theme} section={section} />
    </div>}
  </AdminCard>;
}
