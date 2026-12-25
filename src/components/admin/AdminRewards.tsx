import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Gift, ListChecks, Settings2, UserRoundPlus } from "lucide-react";
import { adminPass } from "@/lib/admin-data";
import { listExtraRewardTasks, loadRewardAdmin, listRewardSettings } from "@/lib/reward-admin.functions";
import { rewardFilterSchema } from "@/lib/rewards";
import { AdminRewardClaims } from "./AdminRewardClaims";
import { AdminExtraRewardTasks } from "./AdminExtraRewardTasks";
import { AdminRewardSettings } from "./AdminRewardSettings";
import { AdminRewardTasks } from "./AdminRewardTasks";
import { Button } from "@/components/ui/button";
import { AdminTurnover } from "./AdminTurnover";
import { AdminRewardAudit } from "./AdminRewardAudit";
import { AdminVip } from "./AdminVip";

export function AdminRewards() {
  const search = useSearch({ from: "/jdckkenffiejdnekcneei" });
  const navigate = useNavigate({ from: "/jdckkenffiejdnekcneei" });
  const load = useServerFn(loadRewardAdmin);
  const loadSettings = useServerFn(listRewardSettings);
  const loadExtraTasks = useServerFn(listExtraRewardTasks);
  const [retry, setRetry] = useState(0);
  const filters = useMemo(() => rewardFilterSchema.parse({
    q: search.rewardQ,
    type: ["egg", "wheel", "envelope"].includes(search.rewardType) ? search.rewardType : "",
    status: ["pending", "completed", "failed"].includes(search.rewardStatus) ? search.rewardStatus : "",
    from: search.rewardFrom,
    to: search.rewardTo,
    page: Math.max(1, search.rewardPage),
    size: 20,
  }), [search]);
  const tab = ["dashboard", "settings", "tasks", "extra", "turnover", "audit", "vip"].includes(search.rewardTab) ? search.rewardTab : "dashboard";
  const reportQuery = useQuery({
    queryKey: ["reward-admin", filters, retry],
    queryFn: () => load({ data: { password: adminPass(), filters } }),
    retry: false,
  });
  const settingsQuery = useQuery({
    queryKey: ["reward-settings", retry],
    queryFn: () => loadSettings({ data: { password: adminPass() } }),
    retry: false,
  });
  const extraTasksQuery = useQuery({
    queryKey: ["reward-extra-tasks", filters.page, retry],
    queryFn: () => loadExtraTasks({ data: { password: adminPass(), page: filters.page } }),
    retry: false,
  });
  const setFilters = (next: Partial<typeof filters>) => {
    const merged = { ...filters, ...next };
    void navigate({ search: (previous) => ({
      ...previous,
      rewardQ: merged.q,
      rewardType: merged.type,
      rewardStatus: merged.status,
      rewardFrom: merged.from,
      rewardTo: merged.to,
      rewardPage: merged.page,
    }) });
  };
  const failed = reportQuery.isError || settingsQuery.isError || extraTasksQuery.isError;
  return (
    <div className="min-w-0 max-w-full space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          { id: "dashboard", label: "Reward Dashboard", Icon: Gift },
          { id: "settings", label: "Amount & Task Settings", Icon: Settings2 },
          { id: "tasks", label: "Task Verification", Icon: ListChecks },
          { id: "extra", label: "UID Extra Tasks", Icon: UserRoundPlus },
          { id: "turnover", label: "Turnover Control", Icon: Settings2 },
          { id: "audit", label: "Audit History", Icon: ListChecks },
          { id: "vip", label: "VIP Level Control", Icon: Settings2 },
        ].map((item) => <button key={item.id} type="button" onClick={() => void navigate({ search: (previous) => ({ ...previous, rewardTab: item.id }) })} className={`flex min-h-12 items-center justify-center gap-2 rounded-xl border border-adm-border px-2 py-2 text-xs font-bold sm:text-sm ${tab === item.id ? "bg-adm-blue text-white" : "bg-adm-panel"}`}><item.Icon className="h-4 w-4 shrink-0" />{item.label}</button>)}
      </div>
      {failed ? <div className="rounded-xl border border-adm-border bg-adm-panel p-6 text-center"><p>Reward data could not be loaded.</p><Button className="mt-3" onClick={() => setRetry((value) => value + 1)}>Try Again</Button></div> : null}
      {!failed && (reportQuery.isPending || settingsQuery.isPending || extraTasksQuery.isPending) ? <p className="rounded-xl bg-adm-panel p-6 text-center">Loading real reward records…</p> : null}
      {!failed && tab === "dashboard" && reportQuery.data ? <AdminRewardClaims report={reportQuery.data.report} filters={filters} onFilters={setFilters} /> : null}
      {!failed && tab === "settings" && settingsQuery.data ? <AdminRewardSettings settings={settingsQuery.data} /> : null}
      {!failed && tab === "tasks" && reportQuery.data ? <AdminRewardTasks tasks={reportQuery.data.tasks} /> : null}
      {!failed && tab === "extra" && extraTasksQuery.data ? <AdminExtraRewardTasks tasks={extraTasksQuery.data.tasks} total={extraTasksQuery.data.total} page={filters.page} onPage={(page) => setFilters({ page })} /> : null}
      {!failed && tab === "turnover" ? <AdminTurnover /> : null}
      {tab === "audit" ? <AdminRewardAudit /> : null}
      {tab === "vip" ? <AdminVip /> : null}
    </div>
  );
}
