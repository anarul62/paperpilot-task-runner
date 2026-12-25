import { useCallback, useEffect, useState } from "react";
import { toast } from "@/lib/i18n/toast";
import { RefreshCw, Search } from "lucide-react";
import { AdminCard, admBtn } from "./AdminShell";
import { adminPass } from "@/lib/admin-data";
import {
  getSearchConsoleReport,
  inspectSearchConsoleUrl,
} from "@/lib/search-console.functions";

type PageStat = {
  page: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
};

type Report = {
  status: "ok";
  siteUrl: string;
  startDate: string;
  endDate: string;
  totals: { clicks: number; impressions: number; ctr: number; position: number };
  pages: PageStat[];
  queries: PageStat[];
  refreshedAt: string;
};

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
const shortPath = (url: string) => {
  try {
    const u = new URL(url);
    return u.pathname === "/" ? "/ (Home)" : u.pathname;
  } catch {
    return url;
  }
};

export function AdminSearchConsole() {
  const [days, setDays] = useState(28);
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const [candidates, setCandidates] = useState<string[]>([]);
  const [siteUrl, setSiteUrl] = useState<string | undefined>(undefined);
  const [index, setIndex] = useState<Record<string, string>>({});
  const [checking, setChecking] = useState("");

  const load = useCallback(
    async (selected?: string, span = days) => {
      setLoading(true);
      setError("");
      try {
        const res = (await getSearchConsoleReport({
          data: {
            password: adminPass(),
            days: span,
            ...(selected ? { siteUrl: selected } : {}),
          },
        }));

        if (res.status === "ok") {
          setReport(res);
          setCandidates([]);
        } else if (res.status === "selection_required") {
          setReport(null);
          setCandidates(res.candidates);
        } else {
          setReport(null);
          setError(res.message);
        }
      } catch (e) {
        setError((parseMigrationValue0(e)).message);
      } finally {
        setLoading(false);
      }
    },
    [days],
  );

  useEffect(() => {
    void load(siteUrl, days);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days]);

  const checkIndex = async (url: string) => {
    setChecking(url);
    try {
      const res = (await inspectSearchConsoleUrl({
        data: { password: adminPass(), url, ...(siteUrl ? { siteUrl } : {}) },
      }));
      if ("coverageState" in res) {
        setIndex((p) => ({ ...p, [url]: res.coverageState }));
      } else if (res.status === "error") {
        toast.error(res.message);
      }
    } catch (e) {
      toast.error((parseMigrationValue1(e)).message);
    } finally {
      setChecking("");
    }
  };

  return (
    <>
      <AdminCard title="Google Search Console">
        <div className="flex flex-wrap items-center gap-2">
          {[7, 28, 90].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              className={`rounded-xl px-3 py-2 text-[14px] font-bold ${
                days === d ? "bg-adm-blue text-white" : "border border-adm-border bg-adm-red-dark"
              }`}
            >
              {d} Enter
            </button>
          ))}
          <button
            type="button"
            onClick={() => void load(siteUrl, days)}
            className={`${admBtn} ml-auto flex items-center gap-2`}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            refresh
          </button>
        </div>

        {error ? <p className="mt-3 text-[14px] text-red-300">{error}</p> : null}

        {candidates.length > 0 ? (
          <div className="mt-3 space-y-2">
            <p className="text-[14px]">Which property’s data do you want to view?</p>
            {candidates.map((c) => (
              <button
                key={c}
                type="button"
                className="block w-full rounded-xl border border-adm-border bg-adm-red-dark px-3 py-2 text-left text-[14px]"
                onClick={() => {
                  setSiteUrl(c);
                  void load(c, days);
                }}
              >
                {c}
              </button>
            ))}
          </div>
        ) : null}

        {report ? (
          <>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {[
                { label: "Clicks", value: report.totals.clicks.toLocaleString() },
                { label: "Impressions", value: report.totals.impressions.toLocaleString() },
                { label: "CTR", value: pct(report.totals.ctr) },
                { label: "Average position", value: report.totals.position.toFixed(1) },
              ].map((s) => (
                <div
                  key={s.label}
                  className="rounded-xl border border-adm-border bg-adm-red-dark px-3 py-3"
                >
                  <p className="text-[12px] opacity-70">{s.label}</p>
                  <p className="text-[20px] font-extrabold">{s.value}</p>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[12px] opacity-70">
              {report.startDate} – {report.endDate} · {report.siteUrl}
            </p>
          </>
        ) : null}
      </AdminCard>

      {report ? (
        <>
          <AdminCard title={`Pages (${report.pages.length})`}>
            {report.pages.length === 0 ? (
              <p className="text-[14px] opacity-70">Google reported no data during this time.</p>
            ) : (
              <div className="space-y-2">
                {report.pages.map((p) => (
                  <div
                    key={p.page}
                    className="rounded-xl border border-adm-border bg-adm-red-dark px-3 py-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[14px] font-bold">{shortPath(p.page)}</span>
                      <span className="shrink-0 text-[14px] font-extrabold">
                        {p.clicks.toLocaleString()} Clicks
                      </span>
                    </div>
                    <p className="mt-1 text-[12px] opacity-75">
                      {p.impressions.toLocaleString()} Impressions · CTR {pct(p.ctr)} · Position{" "}
                      {p.position.toFixed(1)}
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void checkIndex(p.page)}
                        disabled={checking === p.page}
                        className="flex items-center gap-1 rounded-lg border border-adm-border px-2 py-1 text-[12px]"
                      >
                        <Search className="h-3 w-3" />
                        {checking === p.page ? "Checking..." : "Index Status"}
                      </button>
                      {index[p.page] ? (
                        <span className="text-[12px] opacity-80">{index[p.page]}</span>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </AdminCard>

          <AdminCard title="Top search keywords">
            {report.queries.length === 0 ? (
              <p className="text-[14px] opacity-70">No keyword data.</p>
            ) : (
              <div className="space-y-1">
                {report.queries.map((q) => (
                  <div
                    key={q.page}
                    className="flex items-center justify-between gap-2 rounded-lg border border-adm-border bg-adm-red-dark px-3 py-2 text-[13px]"
                  >
                    <span className="truncate">{q.page}</span>
                    <span className="shrink-0 font-bold">
                      {q.clicks} / {q.impressions}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </AdminCard>
        </>
      ) : null}
    </>
  );
}

function parseMigrationValue0(input: unknown): Error {
  
  if (!migrationScoped14(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue1(input: unknown): Error {
  
  if (!migrationScoped15(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }

function migrationScoped14(value: unknown): value is Error { return (migrationRecord(value) && typeof value["name"] === "string" && typeof value["message"] === "string" && (value["stack"] === undefined || typeof value["stack"] === "string") && (value["cause"] === undefined || true)); }

function migrationScoped15(value: unknown): value is Error { return (migrationRecord(value) && typeof value["name"] === "string" && typeof value["message"] === "string" && (value["stack"] === undefined || typeof value["stack"] === "string") && (value["cause"] === undefined || true)); }
