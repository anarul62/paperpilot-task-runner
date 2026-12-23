import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { adminPass } from "@/lib/admin-data";
import { reviewRewardTask } from "@/lib/reward-admin.functions";
import { isRewardType, REWARD_LABELS } from "@/lib/rewards";
import { admBtn } from "./AdminShell";

export type AdminRewardTask = {
  id: string;
  user_id: string;
  reward_type: string;
  status: string;
  verification_method: string;
  created_at: string;
  submitted_at: string | null;
  expires_at: string;
  uid: string;
  nickname: string;
};

export function AdminRewardTasks({ tasks }: { tasks: AdminRewardTask[] }) {
  const queryClient = useQueryClient();
  const review = useServerFn(reviewRewardTask);
  const mutation = useMutation({
    mutationFn: review,
    onSuccess: () => {
      toast.success("Task review saved");
      void queryClient.invalidateQueries({ queryKey: ["reward-admin"] });
    },
    onError: () => toast.error("Task review failed"),
  });
  return (
    <section className="min-w-0 max-w-full rounded-2xl border border-adm-border bg-adm-panel p-4 text-adm-ink">
      <h3 className="text-lg font-bold">Golden Egg & Reward Task Verification</h3>
      <p className="mt-1 text-sm text-adm-ink/70">Only pending manual-review tasks can be approved. UID extra tasks verify themselves from real deposit, referral or turnover records and appear here with their automatic verification method.</p>
      <ul className="mt-4 space-y-3">
        {tasks.length ? tasks.map((task) => (
          <li key={task.id} className="rounded-xl border border-adm-border bg-adm-red-dark p-3" translate="no">
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="min-w-0">
                <p className="font-bold">{isRewardType(task.reward_type) ? REWARD_LABELS[task.reward_type] : task.reward_type} · {task.nickname || "Member"}</p>
                <p className="mt-1 break-all text-xs">UID: {task.uid || task.user_id} · Session: {task.id}</p>
                <p className="mt-1 text-xs capitalize">Status: {task.status} · Method: {task.verification_method}</p>
                <p className="mt-1 text-xs">Created: {new Date(task.created_at).toLocaleString("bn-BD")} · Expires: {new Date(task.expires_at).toLocaleString("bn-BD")}</p>
              </div>
              {task.status === "pending" && task.verification_method === "manual_review" ? (
                <div className="flex gap-2">
                  <button type="button" className={admBtn} disabled={mutation.isPending} onClick={() => mutation.mutate({ data: { password: adminPass(), sessionId: task.id, decision: "approve" } })}><Check className="h-4 w-4" />Approve</button>
                  <button type="button" className="rounded-xl bg-destructive px-4 py-2.5 text-sm font-bold text-destructive-foreground" disabled={mutation.isPending} onClick={() => mutation.mutate({ data: { password: adminPass(), sessionId: task.id, decision: "reject" } })}><X className="h-4 w-4" />Reject</button>
                </div>
              ) : null}
            </div>
          </li>
        )) : <li className="py-8 text-center text-sm">No active task sessions.</li>}
      </ul>
    </section>
  );
}
