import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type PageSeoRow = {
  path: string;
  label: string;
  title: string;
  description: string;
  image_url: string;
  enabled: boolean;
  heading?: string;
  content?: string;
  keywords?: string;
};

const COLS = "path, label, title, description, image_url, enabled, heading, content, keywords";

/** Master switch stored on site_config — when off, admin SEO overrides are ignored. */
export async function fetchSeoEnabled(): Promise<boolean> {
  const { data, error } = await supabaseAdmin
    .from("site_config")
    .select("seo_enabled")
    .eq("id", "default")
    .maybeSingle();
  if (error || !data) return true;
  return (data).seo_enabled !== false;
}

export async function setSeoEnabled(enabled: boolean) {
  const { error } = await supabaseAdmin
    .from("site_config")
    .upsert(
      { id: "default", seo_enabled: enabled, updated_at: new Date().toISOString() },
      { onConflict: "id" },
    );
  if (error) throw new Error(error.message);
  return enabled;
}

/** Site-wide Google search tags managed from the admin panel. */
export async function fetchSeoKeywords(): Promise<string> {
  const { data, error } = await supabaseAdmin
    .from("site_config")
    .select("seo_keywords")
    .eq("id", "default")
    .maybeSingle();
  if (error || !data) return "";
  return ((data as { seo_keywords: string | null }).seo_keywords ?? "").trim();
}

export async function setSeoKeywords(keywords: string) {
  const { error } = await supabaseAdmin
    .from("site_config")
    .upsert(
      { id: "default", seo_keywords: keywords, updated_at: new Date().toISOString() },
      { onConflict: "id" },
    );
  if (error) throw new Error(error.message);
  return keywords;
}

export async function fetchPageSeo(path: string): Promise<PageSeoRow | null> {
  if (!(await fetchSeoEnabled())) return null;
  const { data, error } = await supabaseAdmin
    .from("page_seo")
    .select(COLS)
    .eq("path", path)
    .maybeSingle();
  if (error) return null;
  const row = (data as PageSeoRow | null) ?? null;
  if (!row || row.enabled === false) return null;
  return row;
}

/** Row lookup that ignores the SEO master switch (used by the dynamic page renderer). */
export async function fetchPageRow(path: string): Promise<PageSeoRow | null> {
  const { data, error } = await supabaseAdmin
    .from("page_seo")
    .select(COLS)
    .eq("path", path)
    .maybeSingle();
  if (error) return null;
  const row = (data as PageSeoRow | null) ?? null;
  if (!row || row.enabled === false) return null;
  return row;
}

export async function fetchAllPageSeo(): Promise<PageSeoRow[]> {
  const { data, error } = await supabaseAdmin
    .from("page_seo")
    .select(COLS)
    .order("path", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []);
}

export async function savePageSeo(row: PageSeoRow) {
  const { error } = await supabaseAdmin
    .from("page_seo")
    .upsert({ ...row, updated_at: new Date().toISOString() }, { onConflict: "path" });
  if (error) throw new Error(error.message);
  return fetchAllPageSeo();
}

export async function deletePageSeo(path: string) {
  const { error } = await supabaseAdmin.from("page_seo").delete().eq("path", path);
  if (error) throw new Error(error.message);
  return fetchAllPageSeo();
}

/** Enabled paths for sitemap generation. */
export async function fetchSitemapPaths(): Promise<string[]> {
  const { data, error } = await supabaseAdmin
    .from("page_seo")
    .select("path, enabled")
    .order("path", { ascending: true });
  if (error || !data) return [];
  return (data as { path: string; enabled: boolean }[])
    .filter((r) => r.enabled !== false && r.path.startsWith("/"))
    .map((r) => r.path);
}
