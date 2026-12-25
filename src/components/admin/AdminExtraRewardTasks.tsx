import { useLanguage } from "@/lib/i18n/context";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Pencil, Save, Trash2, UserRoundPlus } from "lucide-react";
import { toast } from "@/lib/i18n/toast";
import { adminPass } from "@/lib/admin-data";
import { deleteExtraRewardTask, saveExtraRewardTask } from "@/lib/reward-admin.functions";
import { channelFields, channelOf, extraRewardTaskInputSchema, extraTaskTargetLabel, hasFixedTarget, isTaskChannel, TASK_CHANNELS, type AdminExtraRewardTask, type ExtraRewardTaskInput } from "@/lib/reward-extra-tasks";
import { money, REWARD_LABELS } from "@/lib/rewards";
import { admBtn, admInput } from "./AdminShell";
import { useQuery } from "@tanstack/react-query";
import { getPaymentTypesPublic } from "@/lib/payment-types.functions";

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
  game_category: "",
  game_provider: "",
  deposit_channel: "",
  task_url: "",
  repeat_mode: "daily",
};
const GAME_CATEGORIES = ["slots", "live", "sports", "crash", "other"];

function inputFromTask(task: AdminExtraRewardTask): ExtraRewardTaskInput {
  return {
    id: task.id,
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
    game_category: task.game_category,
    game_provider: task.game_provider,
    deposit_channel: task.deposit_channel,
    task_url: task.task_url,
    repeat_mode: task.repeat_mode,
  };
}

export function AdminExtraRewardTasks({ tasks, total, page, onPage }: { tasks: AdminExtraRewardTask[]; total: number; page: number; onPage: (page: number) => void }) {
  const { locale, t } = useLanguage();
  const queryClient = useQueryClient();
  const saveFn = useServerFn(saveExtraRewardTask);
  const deleteFn = useServerFn(deleteExtraRewardTask);
  const loadMethods = useServerFn(getPaymentTypesPublic);
  const methods = useQuery({ queryKey: ["reward-deposit-methods"], queryFn: () => loadMethods() });
  const [draft, setDraft] = useState<ExtraRewardTaskInput>(EMPTY_TASK);
  const [date, setDate] = useState("");
  const patch = (value: Partial<ExtraRewardTaskInput>) => setDraft((current) => ({ ...current, ...value }));
  const mutation = useMutation({
    mutationFn: saveFn,
    onSuccess: (saved) => {
      toast.success(`Extra task saved for UID ${saved.user_uid}`);
      if (!draft.id) { setDraft((current) => ({ ...current, expires_at: null })); setDate(""); }
      void queryClient.invalidateQueries({ queryKey: ["reward-extra-tasks"] });
      void queryClient.invalidateQueries({ queryKey: ["daily-rewards"] });
    },
    onError: (error) => toast.error(error instanceof Error && error.message.includes("UID") ? "No member account matches this UID" : error instanceof Error && error.message.includes("expiry") ? "Choose a future expiry or leave it empty" : "Extra task was not saved"),
  });
  const deletion = useMutation({
    mutationFn: deleteFn,
    onSuccess: async () => {
      toast.success("Extra task deleted; completed claims are preserved");
      await queryClient.invalidateQueries({ queryKey: ["reward-extra-tasks"] });
      await queryClient.invalidateQueries({ queryKey: ["daily-rewards"] });
    },
    onError: () => toast.error("Extra task was not deleted"),
  });
  const remove = (task: AdminExtraRewardTask) => {
    if (window.confirm(t("Delete this extra reward? It will no longer be claimable. Completed claims and wallet credits will remain unchanged."))) deletion.mutate({ data: { password: adminPass(), taskId: task.id } });
  };
  const channel = channelOf(draft);
  const save = () => {
    const checked = extraRewardTaskInputSchema.safeParse(draft);
    if (!checked.success) {
      toast.error(checked.error.issues[0]?.message ?? "Check the task fields");
      return;
    }
    mutation.mutate({ data: { password: adminPass(), task: checked.data } });
  };
  const edit = (task: AdminExtraRewardTask) => {
    setDraft(inputFromTask(task));
    setDate(task.expires_at ? new Date(new Date(task.expires_at).getTime() - new Date(task.expires_at).getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : "");
  };
  return (
    <div className="min-w-0 max-w-full space-y-4 text-adm-ink">
      <section className="rounded-2xl border border-adm-border bg-adm-panel p-4">
        <h3 className="flex items-center gap-2 text-lg font-bold"><UserRoundPlus className="h-5 w-5" />UID Extra Task</h3>
        <p className="mt-1 text-sm text-adm-ink/70">Send a personal task to any member by UID: choose the channel, the required amount and which reward it unlocks. Free: each new send creates a separate gift, even for the same member and game on the same day. Edit only changes that gift; choose New task / gift to send again. Ordinary channels retain one task per member and reward. For ordinary channels, general claim rules also apply unless you enable the personal-task override in reward settings. Existing task sessions keep their original target and fixed reward.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-sm">Member UID<input className={`${admInput} mt-1`} value={draft.uid} onChange={(event) => patch({ uid: event.target.value.trim() })} inputMode="numeric" placeholder="e.g. 1000001" /></label>
          <label className="text-sm">Reward<select className={`${admInput} mt-1`} value={draft.reward_type} onChange={(event) => patch({ reward_type: extraRewardTaskInputSchema.shape.reward_type.parse(event.target.value) })}><option value="egg">Golden Egg</option><option value="envelope">Red Envelope</option><option value="wheel">Lucky Wheel</option></select></label>
          <label className="text-sm">Channel<select className={`${admInput} mt-1`} value={channel} onChange={(event) => { if (isTaskChannel(event.target.value)) patch({ ...channelFields(event.target.value, draft), ...(event.target.value === "app_download" ? { repeat_mode: "once" } : {}) }); }}>{TASK_CHANNELS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
          {hasFixedTarget(draft.task_type) ? null : <label className="text-sm">{extraTaskTargetLabel(draft.task_type)}<input type="number" min="1" step={draft.task_type === "referral" ? "1" : "0.01"} className={`${admInput} mt-1`} value={draft.target_value} onChange={(event) => patch({ target_value: Number(event.target.value) })} /></label>}
          {channel === "valid_referral" ? <label className="text-sm">Deposit required per referred member (৳)<input type="number" min="0.01" step="0.01" className={`${admInput} mt-1`} value={draft.referral_min_deposit} onChange={(event) => patch({ referral_min_deposit: Number(event.target.value) })} /></label> : null}
          {["category_bet", "rounds"].includes(draft.task_type) ? <label className="text-sm">Game Category<input list="reward-task-categories" className={`${admInput} mt-1`} value={draft.game_category} onChange={(event) => patch({ game_category: event.target.value.trim().toLowerCase() })} placeholder="slots" /><datalist id="reward-task-categories">{GAME_CATEGORIES.map((item) => <option key={item} value={item} />)}</datalist></label> : null}
          {["provider_bet", "rounds"].includes(draft.task_type) ? <label className="text-sm">Game Provider<input className={`${admInput} mt-1`} value={draft.game_provider} onChange={(event) => patch({ game_provider: event.target.value.trim() })} placeholder="Exact provider identifier" /></label> : null}
          {["deposit", "first_deposit"].includes(draft.task_type) ? <label className="text-sm">Deposit Channel<select className={`${admInput} mt-1`} value={draft.deposit_channel} onChange={(event) => patch({ deposit_channel: event.target.value })}><option value="">Any verified deposit channel</option>{methods.data?.filter((method) => method.active).map((method) => <option key={method.code} value={method.code}>{method.name}</option>)}</select></label> : null}
          <label className="text-sm">Member receives after completion (৳)<input type="number" min="0.01" step="0.01" className={`${admInput} mt-1`} value={draft.reward_amount} onChange={(event) => patch({ reward_amount: Number(event.target.value) })} /></label>
          <label className="text-sm">Repeat<select className={`${admInput} mt-1`} value={draft.task_type === "free" ? "once" : draft.repeat_mode} disabled={draft.task_type === "app_download" || draft.task_type === "free"} onChange={(event) => patch({ repeat_mode: extraRewardTaskInputSchema.shape.repeat_mode.parse(event.target.value) })}><option value="daily">Every day while enabled</option><option value="once">One time only</option></select></label>
          {["custom", "social"].includes(draft.task_type) ? <label className="text-sm sm:col-span-2">Task Link (HTTPS, optional)<input className={`${admInput} mt-1`} value={draft.task_url} onChange={(event) => patch({ task_url: event.target.value.trim() })} placeholder="https://t.me/yourchannel" /></label> : null}
          <label className="text-sm">Task Expiry (optional)<input type="datetime-local" className={`${admInput} mt-1`} value={date} onChange={(event) => { setDate(event.target.value); patch({ expires_at: event.target.value ? new Date(event.target.value).toISOString() : null }); }} /></label>
          <label className="text-sm sm:col-span-2">Task Title<input className={`${admInput} mt-1`} value={draft.title} onChange={(event) => patch({ title: event.target.value })} /></label>
          <label className="text-sm sm:col-span-2 lg:col-span-3">Instructions<textarea rows={3} className={`${admInput} mt-1`} value={draft.instructions} onChange={(event) => patch({ instructions: event.target.value })} /></label>
          <label className="flex min-h-11 items-center gap-2 rounded-xl border border-adm-border bg-adm-red-dark px-3 text-sm font-bold"><input type="checkbox" className="h-5 w-5" checked={draft.enabled} onChange={(event) => patch({ enabled: event.target.checked })} />Task Enabled</label>
        </div>
        <button type="button" className={`${admBtn} mt-4`} disabled={mutation.isPending || !draft.uid} onClick={save}><Save className="h-4 w-4" />{mutation.isPending ? "Saving…" : draft.id ? "Save changes" : draft.task_type === "free" ? "Send Free gift" : "Save UID Task"}</button>
        <button type="button" className={`${admBtn} mt-4 ml-2`} onClick={() => { setDraft(EMPTY_TASK); setDate(""); }}>New task / gift</button>
        <div className="mt-4 rounded-xl border border-adm-border bg-adm-red-dark p-3 text-xs leading-5">
          <p><strong>How verification works:</strong> Deposit sums credited orders; Bet and Turnover use verified provider records; Refer counts direct signups linked to this UID, and Valid Refer also needs each invited member's deposit. Only records after the member starts the task count.</p>
          <p className="mt-1">App Download is recorded once when the member accepts install or starts the configured APK download; it is always a one-time task. Instructions or cancelling install do not complete it. Custom tasks wait for your approval in Task Verification. Free is a separate extra gift: the member claims it from Home or Reward Center without ordinary deposit/task requirements, and it does not use the ordinary daily claim allowance.</p>
          <p className="mt-1">A completed task pays the fixed amount above, not a random game amount. One verified session can produce only one wallet claim.</p>
        </div>
      </section>
      <section className="rounded-2xl border border-adm-border bg-adm-panel p-4">
        <h3 className="text-lg font-bold">Assigned Extra Tasks</h3>
        <ul className="mt-3 space-y-3">
          {tasks.length ? tasks.map((task) => <li key={task.id} className="grid gap-3 rounded-xl border border-adm-border bg-adm-red-dark p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <div className="min-w-0 text-sm"><p className="font-bold">UID <span translate="no">{task.user_uid}</span> · <span translate="no">{task.username || "Member"}</span> · {REWARD_LABELS[task.reward_type]}</p><p className="mt-1">{TASK_CHANNELS.find((item) => item.id === channelOf(task))?.label}{task.game_category ? ` (${task.game_category})` : ""} · Target {task.target_value} · Reward {money(task.reward_amount)} · {task.repeat_mode === "once" ? "One time" : "Daily"} · {task.enabled ? "Enabled" : "Disabled"}</p>{task.task_type === "referral" ? <p className="mt-1 text-xs">{task.referral_requirement === "signup" ? "Signup only" : `Each referral deposits at least ${money(task.referral_min_deposit)}`}</p> : null}<p className="mt-1 break-words text-xs">{task.title} · Expires: {task.expires_at ? new Date(task.expires_at).toLocaleString(locale) : "Never"}</p></div>
            <div className="flex flex-wrap gap-2"><button type="button" className={admBtn} onClick={() => edit(task)}><Pencil className="h-4 w-4" />Edit</button><button type="button" className={admBtn} disabled={mutation.isPending} onClick={() => mutation.mutate({ data: { password: adminPass(), task: { ...inputFromTask(task), enabled: !task.enabled } } })}>{task.enabled ? "Disable" : "Enable"}</button><button type="button" className={admBtn} disabled={deletion.isPending} onClick={() => remove(task)}><Trash2 className="h-4 w-4" />Delete</button>{task.task_type === "free" ? <button type="button" className={admBtn} onClick={() => { const fresh = inputFromTask(task); delete fresh.id; setDraft({ ...fresh, enabled: true, expires_at: null }); setDate(""); }}>Prepare another gift</button> : null}</div>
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
