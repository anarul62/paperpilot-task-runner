import * as Dialog from "@radix-ui/react-dialog";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, X } from "lucide-react";
import type { ReactNode } from "react";
import { extraTaskProgressPercent, extraTaskTerms, type ExtraRewardTask } from "@/lib/reward-extra-tasks";
import { money, type RewardSettings, type RewardTask } from "@/lib/rewards";
import crown from "@/assets/v81-rw-crown.png.asset.json";
import ribbon from "@/assets/v81-rw-ribbon2.png.asset.json";

const actionClass = "inline-flex min-w-[82px] shrink-0 items-center justify-center rounded-full bg-linear-to-b from-home-gold to-home-hot px-4 py-1.5 text-xs font-bold text-white shadow-md disabled:opacity-60";

function customRequirement(task: Pick<RewardTask, "task_type" | "target_value" | "referral_requirement" | "referral_min_deposit">): ReactNode {
  if (task.task_type === "deposit") return <>আমানত পরিমাণ - যেহেতু টিকিটের দাবি ≥ <span className="font-bold text-home-gold">৳ {taskNumber(task.target_value)}</span></>;
  if (task.task_type === "turnover") return <>গেম টার্নওভার - টিকিটের দাবি ≥ <span className="font-bold text-home-gold">{money(task.target_value)}</span></>;
  if (task.referral_requirement === "deposit") return <>রেফারেল সদস্য ≥ {task.target_value} জন; প্রতিজনের আমানত ≥ <span className="font-bold text-home-gold">{money(task.referral_min_deposit)}</span></>;
  return `আপনার রেফারেল লিংকে নতুন সদস্য ≥ ${task.target_value} জন`;
}

function taskNumber(value: number): string {
  return value.toLocaleString("en-IN", { maximumFractionDigits: 2 });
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
  const target = task?.target_value || customTask?.target_value || 1;
  const progress = verified ? target : task?.progress ?? 0;
  const percent = verified ? 100 : customTask ? extraTaskProgressPercent(progress, target) : 0;
  const description = terms ? customRequirement(terms) : settings.task_description || "টিকিট দাবি করার আগে নির্ধারিত কাজটি সম্পূর্ণ করুন।";
  const verificationMethod = task?.verification_method ?? settings.verification_method;
  const depositTask = terms?.task_type === "deposit" || (!customTask && verificationMethod === "verified_deposit");
  const status = verified ? "কাজ সম্পন্ন হয়েছে" : pending ? "অ্যাডমিন যাচাইয়ের অপেক্ষায়" : "কাজের অগ্রগতি যাচাই করা হচ্ছে";

  let action: ReactNode;
  if (busy) {
    action = <button type="button" disabled className={actionClass}>অপেক্ষা করুন…</button>;
  } else if (verified) {
    action = <button type="button" onClick={() => onOpenChange(false)} className={actionClass}>পুরস্কার নিন</button>;
  } else if (!task) {
    action = <button type="button" onClick={onStart} className={actionClass}>কাজ শুরু করুন</button>;
  } else if (depositTask) {
    action = <Link to="/deposit" onClick={() => onOpenChange(false)} className={actionClass}>জমা</Link>;
  } else {
    action = <button type="button" onClick={onSubmit} className={actionClass}>{pending ? "অনুমোদন দেখুন" : "যাচাই করুন"}</button>;
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[105] bg-background/55" />
        <Dialog.Content data-testid="reward-task-dialog" className="fixed inset-0 z-[110] overflow-y-auto text-foreground outline-none">
          <div className="mx-auto min-h-full w-full max-w-[392px] px-5 pb-8 pt-2 sm:pt-4">
            <div className="relative mx-auto w-full">
              <button type="button" aria-label="Back to reward" onClick={() => onOpenChange(false)} className="absolute left-0 top-5 z-10 grid h-8 w-8 place-items-center rounded-full border-[1.5px] border-foreground/85 bg-background/20 text-foreground"><ChevronLeft className="h-4 w-4" /></button>
              <Dialog.Close aria-label="Close task" className="absolute right-0 top-5 z-10 grid h-8 w-8 place-items-center rounded-full border-[1.5px] border-foreground/85 bg-background/20 text-foreground"><X className="h-4 w-4" /></Dialog.Close>
              <img src={crown.url} alt="" width={256} height={128} className="mx-auto h-14 w-44 object-contain" />
              <div className="relative mx-auto -mt-3.5 w-52 max-w-[66%]">
                <img src={ribbon.url} alt="" width={512} height={128} className="h-11 w-full object-contain" />
                <Dialog.Title className="absolute inset-0 flex items-center justify-center pb-1 text-base font-bold text-white [text-shadow:0_1px_2px_var(--home-bg)]">পুরস্কার</Dialog.Title>
              </div>
            </div>

            <Dialog.Description className="mx-auto mt-2.5 max-w-[310px] text-center text-[13px] font-medium leading-5 text-foreground">
              আপনার টিকিট দাবি করার কাজটি সম্পূর্ণ করুন
            </Dialog.Description>

            <div className="reward-task-progress reward-task-progress-reference relative mx-auto mt-2.5 w-full max-w-[310px]" role="progressbar" aria-label="Task completion percentage" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)}>
              <span style={{ width: `${percent}%` }} />
              <div className="absolute inset-y-0 right-2.5 flex items-center text-xs font-medium text-foreground">{percent.toFixed(2)}%</div>
            </div>

            <div className="mx-auto mt-5 w-full max-w-[310px] rounded-lg bg-foreground/35 px-4 py-3.5 text-foreground shadow-xl backdrop-blur-xs">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2.5">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium leading-5">{description}</p>
                  {!customTask && settings.task_url ? <a href={settings.task_url} target="_blank" rel="noopener noreferrer" className="mt-1.5 inline-block text-xs font-bold text-home-gold underline underline-offset-4">কাজের লিংক খুলুন</a> : null}
                </div>
                {action}
              </div>
              <div className="reward-task-progress reward-task-progress-reference-inner relative mt-3.5" role="progressbar" aria-label="Task requirement progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)}>
                <span style={{ width: `${percent}%` }} />
                <div className="absolute inset-y-0 right-2.5 flex items-center text-xs text-foreground">{taskNumber(progress)}</div>
              </div>
              <div className="mt-0.5 flex items-center justify-between px-1 text-xs text-foreground"><span>0</span><span>{taskNumber(target)}</span></div>
              <p className="sr-only" aria-live="polite">{status}</p>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
