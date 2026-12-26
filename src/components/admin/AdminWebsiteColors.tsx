import { useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/lib/i18n/toast";
import { adminPass } from "@/lib/admin-data";
import { DEFAULT_WEBSITE_THEME, type WebsiteTheme } from "@/lib/website-theme";
import { WEBSITE_THEME_PRESETS } from "@/lib/website-theme-presets";
import { getWebsiteTheme, saveWebsiteTheme } from "@/lib/website-theme.functions";
import { ThemePaintEditor } from "./ThemePaintEditor";
import { ThemeLivePreview } from "./ThemeLivePreview";
import { AdminCard, admBtn } from "./AdminShell";

export function AdminWebsiteColors() {
  const load = useServerFn(getWebsiteTheme); const save = useServerFn(saveWebsiteTheme);
  const client = useQueryClient(); const router = useRouter();
  const query = useQuery({ queryKey: ["website-theme"], queryFn: () => load(), retry: false });
  const [draft, setDraft] = useState<WebsiteTheme | null>(null);
  const [editing, setEditing] = useState(false);
  const [status, setStatus] = useState("");
  const theme = draft ?? query.data?.theme ?? DEFAULT_WEBSITE_THEME;
  const mutation = useMutation({ mutationFn: () => save({ data: { password: adminPass(), theme, version: query.data?.version ?? 0 } }),
    onSuccess: async (saved) => { client.setQueryData(["website-theme"], saved); setDraft(null); setStatus("Changes saved. Website colors are live."); await client.invalidateQueries({ queryKey: ["website-theme"] }); await router.invalidate(); toast.success("Website colors saved"); },
    onError: (error) => { setStatus(error.message); toast.error(error.message); },
  });
  const choose = (next: WebsiteTheme, customize: boolean) => { setDraft(structuredClone(next)); setEditing(customize); setStatus("Unsaved preview — select Save Changes to apply to the website."); };
  return <AdminCard title="Color Change / Theme & Colors">
    <p className="text-sm">30 original reference samples. Select a sample or customize its colors; your existing artwork and features are preserved.</p>
    {query.isPending ? <p role="status" className="mt-4">Loading website colors…</p> : query.isError ? <div className="mt-3"><p role="alert">{query.error.message}</p><button type="button" className={admBtn} onClick={() => query.refetch().catch(() => undefined)}>Reload saved settings</button></div> : <div className="theme-editor-layout mt-4">
      <div className="min-w-0 space-y-4">
        <div className="theme-editor-actions"><span className="text-xs font-bold">Selected: {theme.enabled ? WEBSITE_THEME_PRESETS.find((preset) => preset.id === theme.presetId)?.name : "Original Default"}</span>
          <div className="flex flex-wrap gap-2"><button type="button" className={admBtn} disabled={mutation.isPending || !draft} onClick={() => mutation.mutate()}>{mutation.isPending ? "Saving…" : "Save Changes"}</button><button type="button" className={admBtn} disabled={mutation.isPending} onClick={() => choose(DEFAULT_WEBSITE_THEME, false)}>Reset Default</button><button type="button" className={admBtn} disabled={mutation.isPending || !draft} onClick={() => { setDraft(null); setStatus("Unsaved changes discarded."); }}>Discard Changes</button></div>
        </div>
        <p role="status" className="text-xs">{status || "Choose one of the 30 samples below. Reset Default is previewed first and needs Save Changes."}</p>
        {editing ? <section className="space-y-3"><h3 className="text-base font-bold">Customize Selected Theme</h3><ThemePaintEditor theme={theme} onChange={setDraft} disabled={mutation.isPending} /><button type="button" className={admBtn} onClick={() => setEditing(false)}>Back to samples</button></section> : null}
        <div className="theme-preset-grid">{WEBSITE_THEME_PRESETS.map((preset, index) => <article key={preset.id} className={`theme-preset-card ${theme.enabled && theme.presetId === preset.id ? "theme-preset-selected" : ""}`}>
          <button type="button" aria-label={`Select sample ${index + 1}: ${preset.name}`} aria-pressed={theme.enabled && theme.presetId === preset.id} disabled={mutation.isPending} className="theme-preset-select" onClick={() => choose(preset.theme, false)}>
            <span className="theme-preset-name">{index + 1}. {preset.name}</span><img src={preset.image} alt={`Original sample ${index + 1}: ${preset.name}`} width={230} height={386} loading="lazy" /></button>
          <button type="button" className={`${admBtn} theme-preset-customize mt-2 w-full px-2 py-2 text-xs`} disabled={mutation.isPending} aria-label={`Customize sample ${index + 1}: ${preset.name}`} onClick={() => choose(theme.enabled && theme.presetId === preset.id ? theme : preset.theme, true)}>Customize</button>
        </article>)}</div>
      </div><ThemeLivePreview theme={theme} />
    </div>}
  </AdminCard>;
}
