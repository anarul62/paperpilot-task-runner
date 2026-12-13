/** Google Search Console reads through the Lovable connector gateway (server-only). */

const GATEWAY = "https://connector-gateway.lovable.dev/google_search_console";

function headers() {
  const lovableApiKey = process.env["LOVABLE_API_KEY"];
  const connectionApiKey = process.env["GOOGLE_SEARCH_CONSOLE_API_KEY"];
  if (!lovableApiKey || !connectionApiKey) {
    throw new Error("Google Search Console সংযুক্ত নয়।");
  }
  return {
    Authorization: `Bearer ${lovableApiKey}`,
    "X-Connection-Api-Key": connectionApiKey,
    "Content-Type": "application/json",
  };
}

type SiteEntry = { siteUrl: string; permissionLevel?: string };

export type SiteResolution =
  | { status: "selected"; siteUrl: string }
  | { status: "selection_required"; candidates: string[] };

function coversTarget(siteUrl: string, target: URL) {
  if (siteUrl.startsWith("sc-domain:")) {
    const domain = siteUrl.slice("sc-domain:".length).toLowerCase();
    const host = target.hostname.toLowerCase();
    return host === domain || host.endsWith(`.${domain}`);
  }
  try {
    return target.href.startsWith(new URL(siteUrl).href);
  } catch {
    return false;
  }
}

async function listVerifiedSites(target: URL): Promise<SiteEntry[]> {
  const res = await fetch(`${GATEWAY}/webmasters/v3/sites`, { headers: headers() });
  if (!res.ok) {
    throw new Error(`Search Console প্রপার্টি তালিকা পড়া যায়নি [${res.status}]: ${await res.text()}`);
  }
  const { siteEntry = [] } = parseMigrationValue1((await res.json()));
  return siteEntry.filter(
    (e) => e.permissionLevel !== "siteUnverifiedUser" && coversTarget(e.siteUrl, target),
  );
}

export async function resolveSiteUrl(
  targetUrl: string,
  selectedSiteUrl?: string,
): Promise<SiteResolution> {
  const target = new URL(targetUrl);
  const matches = await listVerifiedSites(target);
  if (selectedSiteUrl) {
    const found = matches.find((m) => m.siteUrl === selectedSiteUrl);
    if (!found) throw new Error("নির্বাচিত প্রপার্টিটি এই সাইটের জন্য ভেরিফায়েড নয়।");
    return { status: "selected", siteUrl: found.siteUrl };
  }
  if (matches.length === 0) throw new Error("এই সাইটের জন্য কোনো ভেরিফায়েড প্রপার্টি নেই।");
  if (matches.length === 1) return { status: "selected", siteUrl: matches[0]!.siteUrl };
  return { status: "selection_required", candidates: matches.map((m) => m.siteUrl) };
}

type QueryRow = { keys?: string[]; clicks?: number; impressions?: number; ctr?: number; position?: number };

async function searchAnalytics(siteUrl: string, body: Record<string, unknown>) {
  const res = await fetch(
    `${GATEWAY}/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`,
    { method: "POST", headers: headers(), body: JSON.stringify(body) },
  );
  if (res.status === 403) {
    throw new Error("এই Google অ্যাকাউন্টের এই প্রপার্টিতে অ্যাক্সেস নেই।");
  }
  if (!res.ok) throw new Error(`Search Console কল ব্যর্থ [${res.status}]: ${await res.text()}`);
  const json = parseMigrationValue2((await res.json()));
  return json.rows ?? [];
}

const dayString = (offsetDays: number) => {
  const d = new Date(Date.now() - offsetDays * 86400000);
  return d.toISOString().slice(0, 10);
};

export type PageStat = {
  page: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
};

export type ScReport = {
  status: "ok";
  siteUrl: string;
  startDate: string;
  endDate: string;
  totals: { clicks: number; impressions: number; ctr: number; position: number };
  pages: PageStat[];
  queries: PageStat[];
  refreshedAt: string;
};

export async function buildReport(
  targetUrl: string,
  selectedSiteUrl: string | undefined,
  days: number,
): Promise<ScReport | { status: "selection_required"; candidates: string[] }> {
  const resolution = await resolveSiteUrl(targetUrl, selectedSiteUrl);
  if (resolution.status === "selection_required") return resolution;

  // Search Console data lags ~2-3 days.
  const endDate = dayString(3);
  const startDate = dayString(3 + days);
  const base = { startDate, endDate, type: "web" as const };

  const [totalRows, pageRows, queryRows] = await Promise.all([
    searchAnalytics(resolution.siteUrl, { ...base }),
    searchAnalytics(resolution.siteUrl, { ...base, dimensions: ["page"], rowLimit: 100 }),
    searchAnalytics(resolution.siteUrl, { ...base, dimensions: ["query"], rowLimit: 25 }),
  ]);

  

  const t = totalRows[0];
  return {
    status: "ok",
    siteUrl: resolution.siteUrl,
    startDate,
    endDate,
    totals: {
      clicks: t?.clicks ?? 0,
      impressions: t?.impressions ?? 0,
      ctr: t?.ctr ?? 0,
      position: t?.position ?? 0,
    },
    pages: map(pageRows).toSorted((a, b) => b.clicks - a.clicks || b.impressions - a.impressions),
    queries: map(queryRows),
    refreshedAt: new Date().toISOString(),
  };
}

export type IndexStatus = {
  url: string;
  verdict: string;
  coverageState: string;
  lastCrawlTime?: string | undefined;
  googleCanonical?: string | undefined;
};

export async function inspectUrl(
  targetUrl: string,
  selectedSiteUrl: string | undefined,
  inspectionUrl: string,
): Promise<IndexStatus | { status: "selection_required"; candidates: string[] }> {
  const resolution = await resolveSiteUrl(targetUrl, selectedSiteUrl);
  if (resolution.status === "selection_required") return resolution;

  const res = await fetch(`${GATEWAY}/v1/urlInspection/index:inspect`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ inspectionUrl, siteUrl: resolution.siteUrl }),
  });
  if (!res.ok) throw new Error(`URL পরীক্ষা ব্যর্থ [${res.status}]: ${await res.text()}`);
  const json = parseMigrationValue3((await res.json()));
  const r = json.inspectionResult?.indexStatusResult ?? {};
  return {
    url: inspectionUrl,
    verdict: r.verdict ?? "UNKNOWN",
    coverageState: r.coverageState ?? "অজানা",
    lastCrawlTime: r.lastCrawlTime,
    googleCanonical: r.googleCanonical,
  };
}

const map = (rows: QueryRow[]): PageStat[] =>
    rows.map((r) => ({
      page: r.keys?.[0] ?? "",
      clicks: r.clicks ?? 0,
      impressions: r.impressions ?? 0,
      ctr: r.ctr ?? 0,
      position: r.position ?? 0,
    }));

function parseMigrationValue1(input: unknown): { siteEntry?: SiteEntry[] } {
  
  if (!migrationScoped43(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue2(input: unknown): { rows?: QueryRow[] } {
  
  if (!migrationScoped44(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue3(input: unknown): {
    inspectionResult?: {
      indexStatusResult?: {
        verdict?: string;
        coverageState?: string;
        lastCrawlTime?: string;
        googleCanonical?: string;
      };
    };
  } {
  
  if (!migrationScoped45(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }

function migrationScoped43(value: unknown): value is { siteEntry?: SiteEntry[] } { return (migrationRecord(value) && (value["siteEntry"] === undefined || (Array.isArray(value["siteEntry"]) && value["siteEntry"].every((item1: unknown) => (migrationRecord(item1) && typeof item1["siteUrl"] === "string" && (item1["permissionLevel"] === undefined || typeof item1["permissionLevel"] === "string")))))); }

function migrationScoped44(value: unknown): value is { rows?: QueryRow[] } { return (migrationRecord(value) && (value["rows"] === undefined || (Array.isArray(value["rows"]) && value["rows"].every((item1: unknown) => (migrationRecord(item1) && (item1["keys"] === undefined || (Array.isArray(item1["keys"]) && item1["keys"].every((item3: unknown) => typeof item3 === "string"))) && (item1["clicks"] === undefined || (typeof item1["clicks"] === "number" && Number.isFinite(item1["clicks"]))) && (item1["impressions"] === undefined || (typeof item1["impressions"] === "number" && Number.isFinite(item1["impressions"]))) && (item1["ctr"] === undefined || (typeof item1["ctr"] === "number" && Number.isFinite(item1["ctr"]))) && (item1["position"] === undefined || (typeof item1["position"] === "number" && Number.isFinite(item1["position"])))))))); }

function migrationScoped45(value: unknown): value is {
    inspectionResult?: {
      indexStatusResult?: {
        verdict?: string;
        coverageState?: string;
        lastCrawlTime?: string;
        googleCanonical?: string;
      };
    };
  } { return (migrationRecord(value) && (value["inspectionResult"] === undefined || (migrationRecord(value["inspectionResult"]) && (value["inspectionResult"]["indexStatusResult"] === undefined || (migrationRecord(value["inspectionResult"]["indexStatusResult"]) && (value["inspectionResult"]["indexStatusResult"]["verdict"] === undefined || typeof value["inspectionResult"]["indexStatusResult"]["verdict"] === "string") && (value["inspectionResult"]["indexStatusResult"]["coverageState"] === undefined || typeof value["inspectionResult"]["indexStatusResult"]["coverageState"] === "string") && (value["inspectionResult"]["indexStatusResult"]["lastCrawlTime"] === undefined || typeof value["inspectionResult"]["indexStatusResult"]["lastCrawlTime"] === "string") && (value["inspectionResult"]["indexStatusResult"]["googleCanonical"] === undefined || typeof value["inspectionResult"]["indexStatusResult"]["googleCanonical"] === "string")))))); }
