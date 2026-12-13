import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type GscFile = { name: string; content: string };
export type GscSettings = { metaTags: string; files: GscFile[]; domain: string };

let cache: { at: number; value: GscSettings } | null = null;

export async function fetchGsc(fresh = false): Promise<GscSettings> {
  if (!fresh && cache && Date.now() - cache.at < 60_000) return cache.value;
  const { data } = await supabaseAdmin
    .from("site_config")
    .select("gsc_meta_tags, gsc_files, site_domain")
    .eq("id", "default")
    .maybeSingle();
  const files = Array.isArray(data?.gsc_files) ? (parseMigrationValue0(data.gsc_files)) : [];
  const value = {
    metaTags: data?.gsc_meta_tags ?? "",
    files: files.filter((f) => f && typeof f.name === "string"),
    domain: data?.site_domain ?? "",
  };
  cache = { at: Date.now(), value };
  return value;
}

export function clearGscCache() {
  cache = null;
}

/** Accepts full `<meta ... content="X">` tags or bare tokens, one per line. */
export function parseVerificationTokens(raw: string): string[] {
  const out: string[] = [];
  for (const line of raw.split(/\n+/)) {
    const t = line.trim();
    if (!t) continue;
    const m = t.match(/content\s*=\s*["']([^"']+)["']/i);
    const token = (m?.[1] ?? t).trim();
    if (/^[A-Za-z0-9_-]{10,120}$/.test(token) && !out.includes(token)) out.push(token);
  }
  return out;
}

/** Base URL for sitemap/robots: admin domain if set, otherwise the visiting host. */
export async function siteBase(request: Request) {
  const { domain } = await fetchGsc();
  const d = domain.trim().replace(/\/+$/, "");
  if (d) return /^https?:\/\//i.test(d) ? d : `https://${d}`;
  const url = new URL(request.url);
  return `https://${url.host}`;
}

function parseMigrationValue0(input: unknown): GscFile[] {
  
  if (!migrationScoped34(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }

function migrationScoped34(value: unknown): value is GscFile[] { return (Array.isArray(value) && value.every((item0: unknown) => (migrationRecord(item0) && typeof item0["name"] === "string" && typeof item0["content"] === "string"))); }
