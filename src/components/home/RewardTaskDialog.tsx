import * as Dialog from "@radix-ui/react-dialog";
import { Link } from "@tanstack/react-router";
import { CheckCircle2, Clock3, ExternalLink, ShieldCheck, X } from "lucide-react";
import { extraTaskProgressPercent, extraTaskTerms, type ExtraRewardTask } from "@/lib/reward-extra-tasks";
import { money, type RewardSettings, type RewardTask } from "@/lib/rewards";

function customRequirement(task: Pick<RewardTask, "task_type" | "target_value" | "referral_requirement" | "referral_min_deposit">): string {
  if (task.task_type === "deposit") return `Complete ${money(task.target_value)} in verified deposits after starting this task.`;
  if (task.task_type === "turnover") return `Complete ${money(task.target_value)} in verified game turnover after starting this task.`;
  if (task.referral_requirement === "deposit") return `Invite ${task.target_value} new member(s); each must complete at least ${money(task.referral_min_deposit)} in verified deposits.`;
  return `Invite ${task.target_value} new member(s) with your referral link after starting this task.`;
}

export function RewardTaskDialog({
  open,
  settings,
  customTask,
  task,
  busy,
  onOpenChange,
  onStart,
  onSubmit,
}: {
  open: boolean;
  settings: RewardSettings;
  customTask: ExtraRewardTask | undefined;
  task: RewardTask | undefined;
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onStart: () => void;
  onSubmit: () => void;
}) {
  const verified = task?.status === "verified";
  const pending = task?.status === "pending";
  const terms = customTask ? extraTaskTerms(customTask, task) : undefined;
  const progress = task?.progress ?? 0;
  const target = task?.target_value || customTask?.target_value || 0;
  const percent = verified ? 100 : customTask ? extraTaskProgressPercent(progress, target) : 0;
  const title = customTask?.title || settings.task_title || "Reward verification task";
  const description = terms ? customRequirement(terms) : settings.task_description || "Complete the verified requirement before claiming this reward.";
  const verificationMethod = task?.verification_method ?? settings.verification_method;
  const fixedReward = terms?.reward_amount ?? 0;
  const instructions = customTask?.instructions || settings.task_instructions || "Follow the verification method shown below.";
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[105] bg-background/35 backdrop-blur-sm" />
        <Dialog.Content data-testid="reward-task-dialog" className="reward-light-glass fixed left-1/2 top-1/2 z-[110] max-h-[85dvh] w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl p-5 text-foreground outline-none">
          <Dialog.Close aria-label="Close task" className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full border border-foreground/25 bg-foreground/10 text-foreground"><X className="h-4 w-4" /></Dialog.Close>
          <ShieldCheck className="h-9 w-9 text-home-gold" />
          <Dialog.Title className="mt-2 pr-6 text-lg font-extrabold text-home-gold">{title}</Dialog.Title>
          <Dialog.Description className="mt-2 text-sm leading-6 text-home-muted">{description}</Dialog.Description>
          <div className="mt-4 rounded-2xl border border-foreground/20 bg-foreground/10 p-3 text-sm backdrop-blur-md">
            <p className="font-bold">Task instructions</p>
            <p className="mt-1 whitespace-pre-line leading-6 text-home-muted">{instructions}</p>
            {terms?.task_type === "deposit" ? <Link to="/deposit" onClick={() => onOpenChange(false)} className="mt-3 inline-flex rounded-full bg-linear-to-b from-home-gold to-home-hot px-8 py-2 text-sm font-extrabold text-home-bg">Deposit</Link> : null}
            {!customTask && settings.task_url ? <a href={settings.task_url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 font-bold text-home-gold underline underline-offset-4">Open task link <ExternalLink className="h-4 w-4" /></a> : null}
          </div>
          {customTask ? (
            <div className="mt-4 rounded-2xl bg-background/25 p-3">
              <div className="flex items-center justify-between gap-3 text-xs font-bold"><span>{progress.toLocaleString("en-IN", { maximumFractionDigits: 2 })} / {target.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</span><span>Reward {money(fixedReward)}</span></div>
              <div className="reward-task-progress mt-2" role="progressbar" aria-label="Extra task progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)}><span style={{ width: `${percent}%` }} /></div>
            </div>
          ) : null}
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-home-bg/45 p-3 text-sm" aria-live="polite">
            {verified ? <CheckCircle2 className="h-5 w-5 shrink-0 text-home-gold" /> : <Clock3 className="h-5 w-5 shrink-0 text-home-gold" />}
            <span>{verified ? "Task Complete — reward selection unlocked" : pending ? "Waiting for administrator verification" : customTask ? "Progress is checked from your real account records" : task ? "Task is not verified yet" : "A secure task session is required"}</span>
          </div>
          <p className="mt-3 text-xs leading-5 text-home-muted">{customTask ? "Only records created after this task started count. The server verifies every requirement and fixes the reward amount." : `Opening a link never completes a task. ${verificationMethod === "verified_deposit" ? "Only a completed deposit recorded after this session started can verify it." : "An administrator must verify the submitted task."}`}</p>
          {verified ? <button type="button" onClick={() => onOpenChange(false)} className="mt-4 w-full rounded-full bg-home-gold py-2.5 text-sm font-extrabold text-home-bg">Continue to Reward</button> : task ? <button type="button" disabled={busy} onClick={onSubmit} className="mt-4 w-full rounded-full bg-home-gold py-2.5 text-sm font-extrabold text-home-bg disabled:opacity-60">{busy ? "Checking…" : customTask ? "Verify task progress" : pending ? "Check approval" : verificationMethod === "verified_deposit" ? "Verify completed deposit" : "Submit for admin review"}</button> : <button type="button" disabled={busy} onClick={onStart} className="mt-4 w-full rounded-full bg-home-gold py-2.5 text-sm font-extrabold text-home-bg disabled:opacity-60">{busy ? "Creating session…" : "Start secure task"}</button>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
