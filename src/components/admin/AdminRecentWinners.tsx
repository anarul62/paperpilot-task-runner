import { useLanguage } from "@/lib/i18n/context";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AdminCard, admBtn } from "./AdminShell";
import { adminPass } from "@/lib/admin-data";
import { toast } from "@/lib/i18n/toast";
import { getAdminRecentWinners, saveRecentWinners, uploadRecentWinners } from "@/lib/recent-winners.functions";
import { WINNERS_QUERY_KEY, type WinnerRow } from "@/lib/recent-winners";

export function AdminRecentWinners() {
  const { t } = useLanguage();
  const client = useQueryClient();
  const load = useServerFn(getAdminRecentWinners);
  const save = useServerFn(saveRecentWinners);
  const upload = useServerFn(uploadRecentWinners);
  const query = useQuery({ queryKey: ["admin-recent-winners"], queryFn: () => load({ data: { password: adminPass() } }), retry: false });
  const success = async () => { await client.invalidateQueries({ queryKey: ["admin-recent-winners"] }); await client.invalidateQueries({ queryKey: WINNERS_QUERY_KEY }); toast.success("Recent winners saved"); };
  const saving = useMutation({ mutationFn: (rows: WinnerRow[]) => save({ data: { password: adminPass(), version: query.data?.version ?? 0, rows } }), onSuccess: success, onError: (error) => toast.error(error.message) });
  const uploading = useMutation({ mutationFn: async (file: File) => {
    if (file.size > 1024 * 1024) throw new Error("JSON must be under 1 MB");
    return upload({ data: { password: adminPass(), version: query.data?.version ?? 0, json: await file.text() } });
  }, onSuccess: success, onError: (error) => toast.error(error.message) });
  const rows = query.data?.rows ?? [];
  const busy = query.isFetching || saving.isPending || uploading.isPending;
  return <AdminCard title="Recent Winners">
    <p className="mb-3 text-sm">Upload JSON with data.dataList (GetDailyProfitRank.php format), or a JSON array. Maximum 500 rows / 1 MB. Upload replaces this list only. Names are masked; these display records never change wallets.</p>
    <label className="block text-sm">Upload winners JSON<input type="file" accept=".json,.php,application/json" disabled={busy || !query.data} className="my-3 block w-full" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file && (!rows.length || window.confirm(t("Replace the current recent winners list?")))) uploading.mutate(file); }} /></label>
    {query.isPending ? <p>Loading winners…</p> : query.isError ? <div role="alert">{t(query.error.message)}<button type="button" className={admBtn} onClick={() => { query.refetch().catch(() => toast.error("Could not reload winners")); }}>Reload winners</button></div> : <>
      <div className="mb-3 flex items-center justify-between gap-2"><p>{rows.length} <span>winners</span></p><button type="button" className={admBtn} disabled={busy || !rows.length} onClick={() => { if (window.confirm(t("Delete all recent winners? Wallet and reward history will not change."))) saving.mutate([]); }}>Delete all winners</button></div>
      <ul className="max-h-96 space-y-2 overflow-y-auto">{rows.map((row) => <li key={row.id} className="flex min-w-0 items-center justify-between gap-3 rounded-lg border border-adm-border p-3"><div className="min-w-0"><p className="truncate font-bold">{row.game}</p><p className="text-xs">{row.nickname} · {row.amount.toLocaleString("en-US")}</p></div><button type="button" className={admBtn} disabled={busy} aria-label={`Delete winner ${row.id}`} onClick={() => { if (window.confirm(t("Delete this recent winner?"))) saving.mutate(rows.filter((item) => item.id !== row.id)); }}>Delete</button></li>)}</ul>
      {!rows.length ? <p>No uploaded winners yet.</p> : null}
    </>}
  </AdminCard>;
}
