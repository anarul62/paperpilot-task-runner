import { useLanguage } from "@/lib/i18n/context";
import { useEffect, useState } from "react";
import { Download, Search } from "lucide-react";
import { toast } from "@/lib/i18n/toast";
import { adminPass } from "@/lib/admin-data";
import { deliverFile } from "@/lib/file-download";
import { money, REWARD_LABELS, type RewardAdminData, type RewardFilters } from "@/lib/rewards";
import { admBtn, admInput } from "./AdminShell";
import { Button } from "@/components/ui/button";

export function AdminRewardClaims({
  report,
  filters,
  onFilters,
}: {
  report: RewardAdminData;
  filters: RewardFilters;
  onFilters: (next: Partial<RewardFilters>) => void;
}) {
  const { locale } = useLanguage();
  const [draft, setDraft] = useState(filters);
  const [exportBlob, setExportBlob] = useState<Blob | null>(null);
  const [preparing, setPreparing] = useState(false);
  useEffect(() => setDraft(filters), [filters]);
  useEffect(() => setExportBlob(null), [filters]);
  const stats = [
    ["Total Reward Claims", report.stats.total_claims],
    ["Total Reward Distributed", money(report.stats.distributed)],
    ["Total Pending Claims", report.stats.pending],
    ["Total Completed Claims", report.stats.completed],
    ["Total Active Reward Users", report.stats.active_users],
    ["Total Golden Egg Claims", report.stats.egg],
    ["Total Lucky Wheel Claims", report.stats.wheel],
    ["Total Red Envelope Claims", report.stats.envelope],
  ] as const;
  const pages = Math.max(1, Math.ceil(report.total / filters.size));
  const prepareExport = async () => {
    setPreparing(true);
    try {
      const response = await fetch("/api/admin/rewards/export", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ credential: adminPass(), filters }),
      });
      if (!response.ok) throw new Error("Export failed");
      setExportBlob(await response.blob());
      toast.success("Export is ready");
    } catch {
      toast.error("Export could not be prepared");
    } finally {
      setPreparing(false);
    }
  };
  return (
    <div className="min-w-0 max-w-full space-y-4">
      <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 lg:grid-cols-[repeat(4,minmax(0,1fr))]">
        {stats.map(([label, value]) => <section key={label} className="rounded-xl border border-adm-border bg-adm-panel p-3"><p className="text-xs text-adm-ink/70">{label}</p><p className="mt-1 break-words text-xl font-bold text-adm-ink">{value}</p></section>)}
      </div>
      <section className="min-w-0 max-w-full overflow-hidden rounded-2xl border border-adm-border bg-adm-panel p-4 text-adm-ink">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-bold">Recent Reward Claims</h3>
          <div className="flex gap-2">
            <Button type="button" variant="outline" className="border-adm-border bg-adm-red-dark text-adm-ink hover:bg-adm-red-dark hover:text-adm-ink" disabled={preparing} onClick={() => void prepareExport()}><Download />{preparing ? "Preparing…" : "Prepare Export"}</Button>
            {exportBlob ? <Button type="button" onClick={() => void deliverFile(exportBlob, "reward-transactions.csv")}>Download CSV</Button> : null}
          </div>
        </div>
        <form className="mt-4 grid gap-2 sm:grid-cols-[repeat(2,minmax(0,1fr))] lg:grid-cols-[repeat(6,minmax(0,1fr))]" onSubmit={(event) => { event.preventDefault(); onFilters({ ...draft, page: 1 }); }}>
          <label className="relative sm:col-span-2"><span className="sr-only">Search User ID or Username</span><Search className="absolute left-3 top-3 h-4 w-4" /><input aria-label="Search User ID or Username" placeholder="User ID, username or transaction" value={draft.q} onChange={(event) => setDraft({ ...draft, q: event.target.value })} className={`${admInput} pl-9`} /></label>
          <select aria-label="Reward Type Filter" value={draft.type} onChange={(event) => setDraft({ ...draft, type: event.target.value })} className={admInput}><option value="">All reward types</option><option value="egg">Golden Egg</option><option value="wheel">Lucky Wheel</option><option value="envelope">Red Envelope</option></select>
          <select aria-label="Claim Status Filter" value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })} className={admInput}><option value="">All statuses</option><option value="pending">Pending</option><option value="completed">Completed</option><option value="failed">Failed</option></select>
          <input aria-label="From claim date" type="date" value={draft.from} onChange={(event) => setDraft({ ...draft, from: event.target.value })} className={admInput} />
          <input aria-label="To claim date" type="date" value={draft.to} onChange={(event) => setDraft({ ...draft, to: event.target.value })} className={admInput} />
          <Button type="submit" className="sm:col-span-2 lg:col-span-6">Apply Filters</Button>
        </form>
        <div className="mt-4 max-w-full overflow-x-auto rounded-xl border border-adm-border">
          <table className="w-full min-w-[1120px] border-collapse text-left text-xs">
            <thead className="bg-adm-red-dark"><tr>{["User ID", "Username", "Reward Type", "Before Balance", "Reward Amount", "After Balance", "Claim Date & Time", "Transaction ID", "Status"].map((heading) => <th key={heading} className="px-3 py-3">{heading}</th>)}</tr></thead>
            <tbody>{report.rows.length ? report.rows.map((row) => <tr key={row.transaction_id} className="border-t border-adm-border"><td translate="no" className="px-3 py-3">{row.user_uid}</td><td translate="no" className="px-3 py-3">{row.username}</td><td className="px-3 py-3">{REWARD_LABELS[row.reward_type]}</td><td className="px-3 py-3">{money(row.before_balance)}</td><td className="px-3 py-3 font-bold">{money(row.reward_amount)}</td><td className="px-3 py-3">{money(row.after_balance)}</td><td className="px-3 py-3">{new Date(row.created_at).toLocaleString(locale)}</td><td translate="no" className="px-3 py-3">{row.transaction_id}</td><td className="px-3 py-3 capitalize">{row.status}</td></tr>) : <tr><td colSpan={9} className="px-3 py-10 text-center">No real reward claims match these filters.</td></tr>}</tbody>
          </table>
        </div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <button type="button" className={admBtn} disabled={filters.page <= 1} onClick={() => onFilters({ page: filters.page - 1 })}>Previous</button>
          <span className="text-sm">Page {filters.page} of {pages} · {report.total} records</span>
          <button type="button" className={admBtn} disabled={filters.page >= pages} onClick={() => onFilters({ page: filters.page + 1 })}>Next</button>
        </div>
      </section>
    </div>
  );
}
