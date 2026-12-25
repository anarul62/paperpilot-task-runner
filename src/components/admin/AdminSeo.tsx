import { adminPass } from "@/lib/admin-data";
import { useEffect, useMemo, useState } from "react";
import { toast } from "@/lib/i18n/toast";
import { Plus, Save, Trash2 } from "lucide-react";
import { AdminCard, admBtn, admInput } from "./AdminShell";
import { AdminGscSetup } from "./AdminGscSetup";
import {
  deletePageSeoEntry,
  listPageSeo,
  savePageSeoEntry,
  setSeoMasterSwitch,
  setSiteSeoKeywords,
} from "@/lib/seo.functions";
import { SEO_PAGES, seoFallback, SEO_OG_IMAGE } from "@/lib/seo";


type Draft = {
  label: string;
  title: string;
  description: string;
  image_url: string;
  enabled: boolean;
  heading: string;
  content: string;
  keywords: string;
};

const emptyDraft = (label = ""): Draft => ({
  label,
  title: "",
  description: "",
  image_url: "",
  enabled: true,
  heading: "",
  content: "",
  keywords: "",
});

const normalizePath = (raw: string) => {
  let p = raw.trim().toLowerCase();
  if (!p) return "";
  p = p.replace(/\s+/g, "-");
  if (!p.startsWith("/")) p = `/${p}`;
  if (p.length > 1) p = p.replace(/\/+$/, "");
  return p;
};

export function AdminSeo() {
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [extraPaths, setExtraPaths] = useState<string[]>([]);
  const [busy, setBusy] = useState("");
  const [master, setMaster] = useState(true);
  const [masterBusy, setMasterBusy] = useState(false);
  const [newPath, setNewPath] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [siteTags, setSiteTags] = useState("");
  const [tagsBusy, setTagsBusy] = useState(false);

  const basePaths = useMemo(() => SEO_PAGES.map((p) => p.path), []);

  useEffect(() => {
    const base: Record<string, Draft> = {};
    for (const p of SEO_PAGES) {
      base[p.path] = {
        label: p.label,
        title: p.title,
        description: p.description,
        image_url: "",
        enabled: true,
        heading: "",
        content: "",
        keywords: p.keywords ?? "",
      };
    }
    setDrafts(base);
    const loadSeo = async () => {
      try {
        const res = await listPageSeo({ data: { password: adminPass() } });
        const next = { ...base };
        const extras: string[] = [];
        for (const r of res.rows) {
          const fb = seoFallback(r.path);
          next[r.path] = {
            label: r.label || fb.label,
            title: r.title || fb.title,
            description: r.description || fb.description,
            image_url: r.image_url || "",
            enabled: r.enabled !== false,
            heading: r.heading ?? "",
            content: r.content ?? "",
            keywords: r.keywords ?? fb.keywords ?? "",
          };
          if (!basePaths.includes(r.path)) extras.push(r.path);
        }
        setDrafts(next);
        setExtraPaths(extras);
        setMaster(res.seoEnabled);
        setSiteTags(res.siteKeywords ?? "");
      } catch { /* Keep defaults when settings cannot be loaded. */ }
    };
    loadSeo().catch(() => undefined);
  }, [basePaths]);

  const saveSiteTags = async () => {
    setTagsBusy(true);
    try {
      await setSiteSeoKeywords({ data: { password: adminPass(), keywords: siteTags } });
      toast.success("Google search tag saved");
    } catch {
      toast.error("Tag not saved");
    }
    setTagsBusy(false);
  };

  const toggleMaster = async (value: boolean) => {
    setMasterBusy(true);
    try {
      await setSeoMasterSwitch({ data: { password: adminPass(), enabled: value } });
      setMaster(value);
      toast.success(value ? "SEO enabled" : "SEO disabled");
    } catch {
      toast.error("Changes not saved");
    }
    setMasterBusy(false);
  };

  const save = async (path: string) => {
    const d = drafts[path];
    if (!d) return;
    if (!d.title.trim() || !d.description.trim()) {
      toast.error("Both title and description are required");
      return;
    }
    const img = d.image_url.trim();
    if (img && !/^https?:\/\//i.test(img)) {
      toast.error("Image link must start with https://");
      return;
    }
    setBusy(path);
    try {
      await savePageSeoEntry({
        data: {
          password: adminPass(),
          path,
          label: d.label.trim(),
          title: d.title.trim(),
          description: d.description.trim(),
          image_url: img,
          enabled: d.enabled,
          heading: d.heading.trim(),
          content: d.content,
          keywords: d.keywords.trim(),
        },
      });
      toast.success(`SEO saved for ${path}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save");
    }
    setBusy("");
  };

  const removeEntry = async (path: string) => {
    setBusy(path);
    try {
      await deletePageSeoEntry({ data: { password: adminPass(), path } });
      setExtraPaths((s) => s.filter((p) => p !== path));
      setDrafts((s) => {
        const next = { ...s };
        delete next[path];
        return next;
      });
      toast.success(`${path} deleted`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete");
    }
    setBusy("");
  };

  const addEntry = () => {
    const path = normalizePath(newPath);
    if (!path) {
      toast.error("Enter the page path, e.g. /bonus");
      return;
    }
    if (drafts[path]) {
      toast.error("This page is already listed");
      return;
    }
    setDrafts((s) => ({ ...s, [path]: emptyDraft(newLabel.trim() || path) }));
    setExtraPaths((s) => [...s, path]);
    setNewPath("");
    setNewLabel("");
    toast.success("Add a title/description below and save");
  };

  const patch = <K extends keyof Draft>(path: string, key: K, value: Draft[K]) =>
    setDrafts((s) => ({ ...s, [path]: { ...(s[path] ?? emptyDraft(path)), [key]: value } }));

  const rows: { path: string; label: string; custom: boolean }[] = [
    ...SEO_PAGES.map((p) => ({ path: p.path, label: p.label, custom: false })),
    ...extraPaths.map((p) => ({ path: p, label: drafts[p]?.label || p, custom: true })),
  ];

  return (
    <>
      <AdminGscSetup />
      <AdminCard title="Google Search Tags (Auto on all pages)">
        <div className="space-y-2">
          <textarea
            value={siteTags}
            onChange={(e) => setSiteTags(e.target.value)}
            placeholder="raxclub1, raxclub1.world, raxclub1.world, raxclub1.world ..."
            aria-label="site google search tags"
            rows={4}
            maxLength={2000}
            className={`${admInput} resize-y`}
          />
          <button
            type="button"
            disabled={tagsBusy}
            onClick={() => void saveSiteTags()}
            className={`${admBtn} flex w-full items-center justify-center gap-2 disabled:opacity-60`}
          >
            <Save className="h-4 w-4" /> Save Tag
          </button>
          <p className="text-[12px] text-foreground/60">
            Enter comma-separated tags. Once saved, across all pages (Home, Register, Login, Profile, Promotion,
            Support) Tags will be added automatically and the site will appear when searched by that name on Google।
          </p>
        </div>
      </AdminCard>

      <AdminCard title="SEO master switch">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[13px] text-foreground/80">
            Disabling this will turn off custom title/description/image and use default SEO।
          </p>
          <button
            type="button"
            disabled={masterBusy}
            onClick={() => void toggleMaster(!master)}
            className={`relative h-7 w-14 shrink-0 rounded-full transition-colors disabled:opacity-60 ${
              master ? "bg-emerald-500" : "bg-foreground/25"
            }`}
            aria-label="SEO master switch"
          >
            <span
              className={`absolute top-0.5 h-6 w-6 rounded-full bg-white transition-all ${
                master ? "left-7" : "left-0.5"
              }`}
            />
          </button>
        </div>
        <p className="mt-2 text-[12px] text-foreground/60">
          Current Status: {master ? "Enabled (ON)" : "Disabled (OFF)"}
        </p>
      </AdminCard>

      <AdminCard title="Add new SEO page">
        <div className="space-y-2">
          <input
            value={newPath}
            onChange={(e) => setNewPath(e.target.value)}
            placeholder="Page path — e.g. /bonus"
            aria-label="new seo path"
            maxLength={120}
            className={admInput}
          />
          <input
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="Name (optional) — e.g. Bonus Offers"
            aria-label="new seo label"
            maxLength={80}
            className={admInput}
          />
          <button
            type="button"
            onClick={addEntry}
            className={`${admBtn} flex w-full items-center justify-center gap-2`}
          >
            <Plus className="h-4 w-4" /> Add
          </button>
          <p className="text-[12px] text-foreground/60">
            After adding, fill in the title, description, and image on that page’s card below and save. Once saved,
            sitemap and this page will be added to Google preview।
          </p>
        </div>
      </AdminCard>

      <p className="mb-3 mt-3 rounded-2xl border border-adm-border bg-adm-red p-3 text-[13px] text-foreground/80">
        Set a unique title, description, and preview image for each page. This appears in Google results and link shares
        will show in preview card. Better to keep title under 60 chars, description under 160।
      </p>

      {rows.map((p) => {
        const d = drafts[p.path] ?? emptyDraft(p.label);
        return (
          <AdminCard key={p.path} title={`${d.label || p.label} — ${p.path}`}>
            <div className="space-y-2">
              {p.custom ? (
                <input
                  value={d.label}
                  onChange={(e) => patch(p.path, "label", e.target.value)}
                  placeholder="Page name"
                  aria-label={`${p.path} label`}
                  maxLength={80}
                  className={admInput}
                />
              ) : null}

              <input
                value={d.title}
                onChange={(e) => patch(p.path, "title", e.target.value)}
                placeholder="Page title"
                aria-label={`${p.path} title`}
                maxLength={120}
                className={admInput}
              />
              <p className="text-right text-[12px] text-foreground/60">
                {d.title.length}/60 characters
              </p>

              <textarea
                value={d.description}
                onChange={(e) => patch(p.path, "description", e.target.value)}
                placeholder="Meta description"
                aria-label={`${p.path} description`}
                rows={3}
                maxLength={320}
                className={`${admInput} resize-none`}
              />
              <p className="text-right text-[12px] text-foreground/60">
                {d.description.length}/160 characters
              </p>

              <input
                value={d.image_url}
                onChange={(e) => patch(p.path, "image_url", e.target.value)}
                placeholder="og:image Link (https://...)"
                aria-label={`${p.path} og image`}
                maxLength={600}
                className={admInput}
              />
              <div className="flex items-center gap-2">
                <img
                  src={d.image_url.trim() || SEO_OG_IMAGE}
                  alt={`${p.path} preview`}
                  className="h-14 w-24 rounded-lg border border-adm-border object-cover"
                />
                <p className="text-[12px] text-foreground/60">
                  If left empty, default raxclub1.world image will be shown (1200×630 recommended)।
                </p>
              </div>

              <input
                value={d.keywords}
                onChange={(e) => patch(p.path, "keywords", e.target.value)}
                placeholder="Google search tags for this page (comma-separated)"
                aria-label={`${p.path} keywords`}
                maxLength={1000}
                className={admInput}
              />

              <input
                value={d.heading}
                onChange={(e) => patch(p.path, "heading", e.target.value)}
                placeholder="Page main heading (H1)"
                aria-label={`${p.path} heading`}
                maxLength={160}
                className={admInput}
              />
              <textarea
                value={d.content}
                onChange={(e) => patch(p.path, "content", e.target.value)}
                placeholder="Page content — leave a blank line to separate paragraphs"
                aria-label={`${p.path} content`}
                rows={6}
                maxLength={20000}
                className={`${admInput} resize-y`}
              />
              <p className="text-[12px] text-foreground/60">
                The page will be created automatically at the newly added path using this title and content।
              </p>

              <label className="flex items-center justify-between gap-2 rounded-xl border border-adm-border px-3 py-2 text-[13px]">
                <span>SEO enabled for this page</span>
                <input
                  type="checkbox"
                  checked={d.enabled}
                  onChange={(e) => patch(p.path, "enabled", e.target.checked)}
                  className="h-4 w-4 accent-emerald-500"
                />
              </label>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy === p.path}
                  onClick={() => void save(p.path)}
                  className={`${admBtn} flex flex-1 items-center justify-center gap-2 disabled:opacity-60`}
                >
                  <Save className="h-4 w-4" /> Save
                </button>
                {p.custom ? (
                  <button
                    type="button"
                    disabled={busy === p.path}
                    onClick={() => void removeEntry(p.path)}
                    className="flex h-10 w-11 items-center justify-center rounded-xl border border-adm-border text-red-400 disabled:opacity-60"
                    aria-label={`${p.path} delete`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                ) : null}
              </div>
            </div>
          </AdminCard>
        );
      })}
    </>
  );
}
