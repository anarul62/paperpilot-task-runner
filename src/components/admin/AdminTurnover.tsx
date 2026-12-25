import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "@/lib/i18n/toast";
import { adminPass } from "@/lib/admin-data";
import { loadTurnoverControl, saveTurnoverControl } from "@/lib/turnover.functions";
import type { TurnoverControl } from "@/lib/turnover";
import { admBtn, admInput, AdminCard } from "./AdminShell";

export function AdminTurnover() {
  const load = useServerFn(loadTurnoverControl);
  const save = useServerFn(saveTurnoverControl);
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ["turnover-control"], queryFn: () => load({ data: { password: adminPass() } }), retry: false });
  const [draft, setDraft] = useState<TurnoverControl | null>(null);
  useEffect(() => { if (query.data) setDraft(query.data); }, [query.data]);
  const mutation = useMutation({
    mutationFn: save,
    onSuccess: async () => {
      toast.success("Turnover settings saved");
      await Promise.all(["turnover-control", "my-turnover", "daily-rewards"].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
    },
    onError: () => toast.error("Turnover settings were not saved"),
  });
  return <AdminCard title="Turnover Control">
    <p className="mb-4 rounded-xl border border-adm-border bg-adm-red-dark p-3 text-sm text-adm-ink">Rules affect new deposits and rewards only. Existing balances and history are not changed. Only verified settled provider events count, once per event, oldest requirement first. Live game/payment providers remain disabled until verified.</p>
    {query.isError ? <p role="alert">Could not load turnover rules. <button type="button" className={admBtn} onClick={() => { query.refetch().catch(() => toast.error("Could not load")); }}>Try Again</button></p> : !draft ? <p>Loading turnover rules…</p> : <form onSubmit={(event) => { event.preventDefault(); mutation.mutate({ data: { password: adminPass(), control: draft } }); }}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex min-h-11 items-center gap-2 text-sm font-bold"><input type="checkbox" checked={draft.settings.enabled} onChange={(event) => setDraft({ ...draft, settings: { ...draft.settings, enabled: event.target.checked } })} />Enable Turnover Rules</label>
        <label className="flex min-h-11 items-center gap-2 text-sm font-bold"><input type="checkbox" checked={draft.settings.withdrawal_lock} onChange={(event) => setDraft({ ...draft, settings: { ...draft.settings, withdrawal_lock: event.target.checked } })} />Lock Withdrawals Until Complete</label>
        <label className="text-sm">Deposit Turnover Multiplier<input className={`${admInput} mt-1`} type="number" min="0" max="1000" step="0.01" required value={draft.settings.deposit_multiplier} onChange={(event) => setDraft({ ...draft, settings: { ...draft.settings, deposit_multiplier: Number(event.target.value) } })} /></label>
      </div>
      <p className="mt-3 text-sm text-adm-muted">Bonus multipliers are set separately in each reward's settings. 0 means no new turnover requirement.</p>
      <h3 className="mt-5 font-bold">Game Category Contribution</h3>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{draft.contributions.map((row) => <label key={row.category} className="text-sm">{row.category} contribution %<input className={`${admInput} mt-1`} type="number" min="0" max="100" step="0.01" required value={row.percentage} onChange={(event) => setDraft({ ...draft, contributions: draft.contributions.map((item) => item.category === row.category ? { ...item, percentage: Number(event.target.value) } : item) })} /></label>)}</div>
      <button type="submit" className={`${admBtn} mt-5 disabled:opacity-60`} disabled={mutation.isPending}>{mutation.isPending ? "Saving…" : "Save Turnover Rules"}</button>
    </form>}
  </AdminCard>;
}