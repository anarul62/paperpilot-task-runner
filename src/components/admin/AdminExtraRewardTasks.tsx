import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Pencil, Save, UserRoundPlus } from "lucide-react";
import { toast } from "sonner";
import { adminPass } from "@/lib/admin-data";
import { saveExtraRewardTask } from "@/lib/reward-admin.functions";
import { extraRewardTaskInputSchema, extraTaskTargetLabel, type AdminExtraRewardTask, type ExtraRewardTaskInput } from "@/lib/reward-extra-tasks";
import { money, REWARD_LABELS } from "@/lib/rewards";
import { admBtn, admInput } from "./AdminShell";

const EMPTY_TASK: ExtraRewardTaskInput = {
  uid: "",
  reward_type: "egg",
  task_type: "deposit",
  target_value: 100,
  reward_amount: 10,
  referral_requirement: "signup",
  referral_min_deposit: 0,
  title: "Extra reward task",
  instructions: "Complete the requirement, then return here to verify your real account progress.",
  enabled: true,
  expires_at: null,
};

function inputFromTask(task: AdminExtraRewardTask): ExtraRewardTaskInput {
  return {
    uid: task.user_uid,
    reward_type: task.reward_type,
    task_type: task.task_type,
    target_value: task.target_value,
    reward_amount: task.reward_amount,
    referral_requirement: task.referral_requirement,
    referral_min_deposit: task.referral_min_deposit,
    title: task.title,
    instructions: task.instructions,
    enabled: task.enabled,
    expires_at: task.expires_at,
  };
}

export function AdminExtraRewardTasks({ tasks, total, page, onPage }: { tasks: AdminExtraRewardTask[]; total: number; page: number; onPage: (page: number) => void }) {
  const queryClient = useQueryClient();
  const saveFn = useServerFn(saveExtraRewardTask);
  const [draft, setDraft] = useState<ExtraRewardTaskInput>(EMPTY_TASK);
  const [date, setDate] = useState("");
  const patch = (value: Partial<ExtraRewardTaskInput>) => setDraft((current) => ({ ...current, ...value }));
  const mutation = useMutation({
    mutationFn: saveFn,
    onSuccess: (saved) => {
      toast.success(`Extra task saved for UID ${saved.user_uid}`);
      void queryClient.invalidateQueries({ queryKey: ["reward-extra-tasks"] });
      void queryClient.invalidateQueries({ queryKey: ["daily-rewards"] });
    },
    onError: (error) => toast.error(error instanceof Error && error.message.includes("UID") ? "No member account matches this UID" : "Extra task was not saved"),
  });
  const save = () => mutation.mutate({ data: { password: adminPass(), task: draft } });
  const edit = (task: AdminExtraRewardTask) => {
    setDraft(inputFromTask(task));
    setDate(task.expires_at ? new Date(new Date(task.expires_at).getTime() - new Date(task.expires_at).getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : "");
  };
  return (
    <div className="min-w-0 max-w-full space-y-4 text-adm-ink">
      <section className="rounded-2xl border border-adm-border bg-adm-panel p-4">
        <h3 className="flex items-center gap-2 text-lg font-bold"><UserRoundPlus className="h-5 w-5" />UID Extra Task</h3>
        <p className="mt-1 text-sm text-adm-ink/70">Assign one Golden Egg or Red Envelope task per member UID. Saving the same UID and game updates its assignment; existing task sessions keep their original target and fixed reward.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-sm">Member UID<input className={`${admInput} mt-1`} value={draft.uid} onChange={(event) => patch({ uid: event.target.value.trim() })} placeholder="Exact member UID" /></label>
          <label className="text-sm">Reward<select className={`${admInput} mt-1`} value={draft.reward_type} onChange={(event) => patch({ reward_type: extraRewardTaskInputSchema.shape.reward_type.parse(event.target.value) })}><option value="egg">Golden Egg</option><option value="envelope">Red Envelope</option></select></label>
          <label className="text-sm">Task Type<select className={`${admInput} mt-1`} value={draft.task_type} onChange={(event) => patch({ task_type: extraRewardTaskInputSchema.shape.task_type.parse(event.target.value) })}><option value="deposit">Deposit</option><option value="referral">Referral</option><option value="turnover">Turnover</option></select></label>
          <label className="text-sm">{extraTaskTargetLabel(draft.task_type)}<input type="number" min="1" step={draft.task_type === "referral" ? "1" : "0.01"} className={`${admInput} mt-1`} value={draft.target_value} onChange={(event) => patch({ target_value: Number(event.target.value) })} /></label>
          <label className="text-sm">Member receives after completion (৳)<input type="number" min="0.01" step="0.01" className={`${admInput} mt-1`} value={draft.reward_amount} onChange={(event) => patch({ reward_amount: Number(event.target.value) })} /></label>
          {draft.task_type === "referral" ? <label className="text-sm">Referral Condition<select className={`${admInput} mt-1`} value={draft.referral_requirement} onChange={(event) => patch({ referral_requirement: extraRewardTaskInputSchema.shape.referral_requirement.parse(event.target.value) })}><option value="signup">Referred signup only</option><option value="deposit">Referred member must deposit</option></select></label> : null}
          {draft.task_type === "referral" && draft.referral_requirement === "deposit" ? <label className="text-sm">Minimum deposit per referred member (৳)<input type="number" min="0.01" step="0.01" className={`${admInput} mt-1`} value={draft.referral_min_deposit} onChange={(event) => patch({ referral_min_deposit: Number(event.target.value) })} /></label> : null}
          <label className="text-sm">Task Expiry (optional)<input type="datetime-local" className={`${admInput} mt-1`} value={date} onChange={(event) => { setDate(event.target.value); patch({ expires_at: event.target.value ? new Date(event.target.value).toISOString() : null }); }} /></label>
          <label className="text-sm sm:col-span-2">Task Title<input className={`${admInput} mt-1`} value={draft.title} onChange={(event) => patch({ title: event.target.value })} /></label>
          <label className="text-sm sm:col-span-2 lg:col-span-3">Instructions<textarea rows={3} className={`${admInput} mt-1`} value={draft.instructions} onChange={(event) => patch({ instructions: event.target.value })} /></label>
          <label className="flex min-h-11 items-center gap-2 rounded-xl border border-adm-border bg-adm-red-dark px-3 text-sm font-bold"><input type="checkbox" className="h-5 w-5" checked={draft.enabled} onChange={(event) => patch({ enabled: event.target.checked })} />Task Enabled</label>
        </div>
        <button type="button" className={`${admBtn} mt-4`} disabled={mutation.isPending || !draft.uid} onClick={save}><Save className="h-4 w-4" />{mutation.isPending ? "Saving…" : "Save UID Task"}</button>
        <div className="mt-4 rounded-xl border border-adm-border bg-adm-red-dark p-3 text-xs leading-5">
          <p><strong>How verification works:</strong> Deposit sums credited orders, Turnover sums provider bet records, and Referral counts direct signups linked to this UID. Only records after the member starts the task count.</p>
          <p className="mt-1">A completed task pays the fixed amount above, not a random game amount. One verified session can produce only one wallet claim.</p>
        </div>
      </section>
      <section className="rounded-2xl border border-adm-border bg-adm-panel p-4">
        <h3 className="text-lg font-bold">Assigned Extra Tasks</h3>
        <ul className="mt-3 space-y-3">
          {tasks.length ? tasks.map((task) => <li key={task.id} className="grid gap-3 rounded-xl border border-adm-border bg-adm-red-dark p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center" translate="no">
            <div className="min-w-0 text-sm"><p className="font-bold">UID {task.user_uid} · {task.username || "Member"} · {REWARD_LABELS[task.reward_type]}</p><p className="mt-1 capitalize">{task.task_type} · Target {task.target_value} · Reward {money(task.reward_amount)} · {task.enabled ? "Enabled" : "Disabled"}</p>{task.task_type === "referral" ? <p className="mt-1 text-xs">{task.referral_requirement === "signup" ? "Signup only" : `Each referral deposits at least ${money(task.referral_min_deposit)}`}</p> : null}<p className="mt-1 break-words text-xs">{task.title} · Expires: {task.expires_at ? new Date(task.expires_at).toLocaleString("bn-BD") : "Never"}</p></div>
            <div className="flex gap-2"><button type="button" className={admBtn} onClick={() => edit(task)}><Pencil className="h-4 w-4" />Edit</button><button type="button" className={admBtn} disabled={mutation.isPending} onClick={() => mutation.mutate({ data: { password: adminPass(), task: { ...inputFromTask(task), enabled: !task.enabled } } })}>{task.enabled ? "Disable" : "Enable"}</button></div>
          </li>) : <li className="py-8 text-center text-sm">No UID extra tasks assigned yet.</li>}
        </ul>
        <div className="mt-4 flex items-center justify-between gap-2 text-sm">
          <button type="button" className={admBtn} disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous tasks</button>
          <span>Page {page} · {total} tasks</span>
          <button type="button" className={admBtn} disabled={page * 20 >= total} onClick={() => onPage(page + 1)}>Next tasks</button>
        </div>
      </section>
    </div>
  );
}
