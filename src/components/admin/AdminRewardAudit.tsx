import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { adminPass } from "@/lib/admin-data";
import { loadRewardAudit } from "@/lib/reward-audit.functions";
import { admBtn, admInput, AdminCard } from "./AdminShell";

export function AdminRewardAudit() {
  const search = useSearch({ from: "/jdckkenffiejdnekcneei" });
  const navigate = useNavigate({ from: "/jdckkenffiejdnekcneei" });
  const load = useServerFn(loadRewardAudit);
  const filters = { before: search.auditBefore ?? null, action: search.auditAction ?? "", type: "" };
  const query = useQuery({
    queryKey: ["reward-audit", filters],
    queryFn: () => load({ data: { password: adminPass(), filters: { ...filters, type: "" } } }),
    retry: false,
  });
  return <AdminCard title="Reward & Turnover Audit History">
    <p className="text-sm opacity-75">রিওয়ার্ড, টাস্ক ও টার্নওভারের সংরক্ষিত পরিবর্তন। এখানে কোনো রেকর্ড মুছতে বা বদলাতে পারবেন না।</p>
    <label className="mt-4 block text-sm font-bold">Action filter
      <input className={`${admInput} mt-1`} value={search.auditAction ?? ""} placeholder="যেমন: reward_settings_updated" onChange={(event) => {
        const action = event.target.value;
        navigate({ search: (previous) => ({ ...previous, auditAction: action || undefined, auditBefore: undefined }) }).catch(() => undefined);
      }} />
    </label>
    {query.isPending ? <p role="status" className="mt-4">ইতিহাস লোড হচ্ছে…</p> : null}
    {query.isError ? <div role="alert" className="mt-4"><p>ইতিহাস লোড করা যায়নি।</p><button type="button" className={`${admBtn} mt-2`} onClick={() => { query.refetch().catch(() => undefined); }}>আবার চেষ্টা করুন</button></div> : null}
    {query.data ? <>
      {query.data.rows.length === 0 ? <p className="mt-4">এই ফিল্টারে কোনো ইতিহাস নেই।</p> : null}
      <ol className="mt-4 space-y-3">{query.data.rows.map((row) => <li key={row.id} className="min-w-0 rounded-xl border border-adm-border bg-adm-panel p-3">
        <p className="break-words font-bold">#{row.id} · {row.action}</p>
        <p className="mt-1 break-all text-xs opacity-75">{new Date(row.created_at).toLocaleString("en-GB")} · {row.reward_type ?? "Turnover / settings"}</p>
        <p className="mt-1 break-all text-xs">Actor: {row.actor}</p>
        <dl className="mt-2 space-y-1 text-xs">{Object.entries(row.details).map(([key, value]) => <div key={key} className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-2"><dt className="break-words opacity-75">{key}</dt><dd className="break-all">{String(value)}</dd></div>)}</dl>
      </li>)}</ol>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className={admBtn} disabled={filters.before === null} onClick={() => { navigate({ search: (previous) => ({ ...previous, auditBefore: undefined }) }).catch(() => undefined); }}>সর্বশেষ ইতিহাস</button>
        <button type="button" className={admBtn} disabled={query.data.next === null} onClick={() => {
          const next = query.data?.next;
          if (next) navigate({ search: (previous) => ({ ...previous, auditBefore: next }) }).catch(() => undefined);
        }}>পুরোনো ইতিহাস</button>
      </div>
    </> : null}
  </AdminCard>;
}