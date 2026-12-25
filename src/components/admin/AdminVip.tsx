import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { loadVipControl, saveVipControl } from "@/lib/vip.functions";
import { vipControlSchema, type VipControl } from "@/lib/vip";
import { adminPass } from "@/lib/admin-data";
import { toast } from "@/lib/i18n/toast";
import { admBtn, admInput, AdminCard } from "./AdminShell";
export function AdminVip() {
  const load = useServerFn(loadVipControl);
  const save = useServerFn(saveVipControl);
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["vip-control"], queryFn: () => load({ data: { password: adminPass() } }), retry: false });
  const [draft, setDraft] = useState<VipControl | null>(null);
  useEffect(() => { if (query.data) setDraft(query.data); }, [query.data]);
  const mutation = useMutation({ mutationFn: save, onSuccess: async (saved) => {
    setDraft(saved); toast.success("VIP rules saved");
    await Promise.all([client.invalidateQueries({ queryKey: ["vip-control"] }), client.invalidateQueries({ queryKey: ["my-vip"] })]);
  }, onError: () => toast.error("VIP rules were not saved. Reload and try again.") });
  return <AdminCard title="VIP Level Control">
    <p className="mb-4 text-sm text-adm-muted">Set each level's cumulative deposit and bet requirements. Both must be complete. Only credited deposits and verified settled bets count. This does not pay bonuses or change wallets.</p>
    {query.isError ? <button className={admBtn} type="button" onClick={() => { query.refetch().catch(() => toast.error("VIP data could not be loaded")); }}>Try Again</button> : !draft ? <p>Loading…</p> : <form onSubmit={(event) => {
      event.preventDefault(); const result = vipControlSchema.safeParse(draft);
      if (!result.success) { toast.error("Check VIP level numbers and requirements"); return; }
      mutation.mutate({ data: { password: adminPass(), control: result.data } });
    }}>
      <fieldset disabled={mutation.isPending} className="space-y-4 disabled:opacity-60">
        <label className="flex min-h-11 items-center gap-2 font-bold"><input type="checkbox" checked={draft.enabled} onChange={(event) => setDraft({ ...draft, enabled: event.target.checked })} />Enable VIP Levels</label>
        {draft.levels.map((row, index) => <div key={index} className="grid gap-3 rounded-xl border border-adm-border p-3 sm:grid-cols-4">
          <label>VIP Level<input className={admInput} type="number" min="1" max="50" required value={row.level} onChange={(event) => setDraft({ ...draft, levels: draft.levels.map((r, i) => i === index ? { ...r, level: Number(event.target.value) } : r) })} /></label>
          <label>Required Deposit<input className={admInput} type="number" min="0" step="0.01" required value={row.deposit} onChange={(event) => setDraft({ ...draft, levels: draft.levels.map((r, i) => i === index ? { ...r, deposit: Number(event.target.value) } : r) })} /></label>
          <label>Required Bet<input className={admInput} type="number" min="0" step="0.01" required value={row.bet} onChange={(event) => setDraft({ ...draft, levels: draft.levels.map((r, i) => i === index ? { ...r, bet: Number(event.target.value) } : r) })} /></label>
          <button className={admBtn} type="button" onClick={() => setDraft({ ...draft, levels: draft.levels.filter((_, i) => i !== index) })}>Remove Level</button>
        </div>)}
        <div className="flex flex-wrap gap-3"><button className={admBtn} type="button" disabled={draft.levels.length >= 50} onClick={() => setDraft({ ...draft, levels: [...draft.levels, { level: Math.max(0, ...draft.levels.map((r) => r.level)) + 1, deposit: 0, bet: 0 }] })}>Add VIP Level</button><button className={admBtn} type="submit">{mutation.isPending ? "Saving…" : "Save VIP Rules"}</button></div>
      </fieldset>
    </form>}
  </AdminCard>;
}
