import { useLanguage } from "@/lib/i18n/context";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, X } from "lucide-react";
import { toast } from "@/lib/i18n/toast";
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
  task_type: string;
  rule_key: string;
  title: string;
  instructions: string;
  task_url: string;
  target_value: number;
  progress: number;
};

export function AdminRewardTasks({ tasks }: { tasks: AdminRewardTask[] }) {
  const { locale } = useLanguage();
  const queryClient = useQueryClient();
  const review = useServerFn(reviewRewardTask);
  const mutation = useMutation({
    mutationFn: review,
    onSuccess: () => {
      toast.success("Task review saved");
      void queryClient.invalidateQueries({ queryKey: ["reward-admin"] });
      void queryClient.invalidateQueries({ queryKey: ["daily-rewards"] });
    },
    onError: () => toast.error("Task review failed"),
  });
  return (
    <section className="min-w-0 max-w-full rounded-2xl border border-adm-border bg-adm-panel p-4 text-adm-ink">
      <h3 className="text-lg font-bold">Golden Egg & Reward Task Verification</h3>
      <p className="mt-1 text-sm text-adm-ink/70">Only pending manual-review tasks can be approved. UID extra tasks verify themselves from real deposit, referral or turnover records and appear here with their automatic verification method.</p>
      <ul className="mt-4 space-y-3">
        {tasks.length ? tasks.map((task) => (
          <li key={task.id} className="rounded-xl border border-adm-border bg-adm-red-dark p-3">
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="min-w-0">
                <p className="font-bold">{isRewardType(task.reward_type) ? REWARD_LABELS[task.reward_type] : task.reward_type} · {task.nickname || "Member"}</p>
                <p className="mt-1 break-all text-xs">UID: {task.uid || "Unavailable"} · Session: {task.id}</p>
                <p className="mt-1 text-sm font-bold">{task.title} · {task.task_type} {task.rule_key ? `(${task.rule_key})` : ""}</p>
                {task.instructions ? <p className="mt-1 whitespace-pre-wrap text-xs">{task.instructions}</p> : null}
                {task.task_url ? <a href={task.task_url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block break-all text-xs underline">View task link</a> : null}
                <p className="mt-1 text-xs">Progress: {task.progress} / {task.target_value}</p>
                <p className="mt-1 text-xs capitalize">Status: {task.status} · Method: {task.verification_method}</p>
                <p className="mt-1 text-xs">Created: {new Date(task.created_at).toLocaleString(locale)} · Expires: {new Date(task.expires_at).toLocaleString(locale)}</p>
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
