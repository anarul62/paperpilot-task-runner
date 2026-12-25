import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { extraTaskProgressPercent, extraTaskTerms, type ExtraRewardTask } from "@/lib/reward-extra-tasks";
import { money, type RewardSettings, type RewardTask } from "@/lib/rewards";
import { RewardRequirementCard, RewardTicketShell, ticketActionClass as actionClass, ticketNumber } from "./RewardTicketShell";

import { RewardTaskCountdown } from "./RewardTaskCountdown";

const gold = "font-bold text-home-gold";

function customRequirement(task: Pick<RewardTask, "task_type" | "target_value" | "referral_requirement" | "referral_min_deposit">, assignment: ExtraRewardTask): ReactNode {
  switch (task.task_type) {
    case "deposit": return <>আমানত পরিমাণ - যেহেতু টিকিটের দাবি ≥ <span className={gold}>৳ {ticketNumber(task.target_value)}</span></>;
    case "turnover": return <>গেম টার্নওভার - টিকিটের দাবি ≥ <span className={gold}>{money(task.target_value)}</span></>;
    case "bet": return <>বেটের পরিমাণ - টিকিটের দাবি ≥ <span className={gold}>{money(task.target_value)}</span></>;
    case "category_bet": return <><span translate="no" className="uppercase">{assignment.game_category}</span> গেমে বেট - টিকিটের দাবি ≥ <span className={gold}>{money(task.target_value)}</span></>;
    case "provider_bet": return <>নির্ধারিত প্রোভাইডারে বেট ≥ <span className={gold}>{money(task.target_value)}</span></>;
    case "rounds": return `নির্ধারিত গেমে ${ticketNumber(task.target_value)}টি বেট সম্পন্ন করুন`;
    case "login_streak": return `টানা ${ticketNumber(task.target_value)} দিন লগইন করুন`;
    case "first_deposit": return `প্রথম আমানত কমপক্ষে ${money(task.target_value)} করুন`;
    case "social": return assignment.instructions || assignment.title || "নির্ধারিত চ্যানেলে যোগ দিয়ে অনুমোদনের জন্য জমা দিন";
    case "app_download": return "অ্যাপ ডাউনলোড করুন — এটি একবারই করতে হবে";
    case "custom": return assignment.instructions || assignment.title || "নির্ধারিত কাজটি সম্পন্ন করে জমা দিন";
    case "free": return "আপনার জন্য একটি ফ্রি পুরস্কার প্রস্তুত আছে";
    default:
      if (task.referral_requirement === "deposit") return <>রেফারেল সদস্য ≥ {task.target_value} জন; প্রতিজনের আমানত ≥ <span className={gold}>{money(task.referral_min_deposit)}</span></>;
      return `আপনার রেফারেল লিংকে নতুন সদস্য ≥ ${task.target_value} জন`;
  }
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
  onDownload,
}: {
  open: boolean;
  settings: RewardSettings;
  customTask: ExtraRewardTask | undefined;
  task: RewardTask | undefined;
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onStart: () => void;
  onSubmit: () => void;
  onDownload: () => void;
}) {
  const verified = task?.status === "verified";
  const pending = task?.status === "pending";
  const terms = customTask ? extraTaskTerms(customTask, task) : undefined;
  const target = task?.target_value || customTask?.target_value || 1;
  const progress = verified ? target : task?.progress ?? 0;
  const percent = verified ? 100 : customTask ? extraTaskProgressPercent(progress, target) : 0;
  const description = terms && customTask ? customRequirement(terms, customTask) : settings.task_description || "টিকিট দাবি করার আগে নির্ধারিত কাজটি সম্পূর্ণ করুন।";
  const verificationMethod = task?.verification_method ?? settings.verification_method;
  const type = terms?.task_type;
  const depositTask = type === "deposit" || type === "first_deposit" || (!customTask && verificationMethod === "verified_deposit");
  const status = verified ? "কাজ সম্পন্ন হয়েছে" : pending ? "অ্যাডমিন যাচাইয়ের অপেক্ষায়" : "কাজের অগ্রগতি যাচাই করা হচ্ছে";
  const taskUrl = customTask ? customTask.task_url : settings.task_url;
  const close = () => onOpenChange(false);

  let action: ReactNode;
  if (busy) {
    action = <button type="button" disabled className={actionClass}>অপেক্ষা করুন…</button>;
  } else if (verified) {
    action = <button type="button" onClick={close} className={actionClass}>পুরস্কার নিন</button>;
  } else if (!task) {
    action = <button type="button" onClick={onStart} className={actionClass}>কাজ শুরু করুন</button>;
  } else if (depositTask) {
    action = <Link to="/deposit" onClick={close} className={actionClass}>জমা</Link>;
  } else if (type === "referral") {
    action = <Link to="/invite-friends" onClick={close} className={actionClass}>আমন্ত্রণ</Link>;
  } else if (type === "turnover" || type === "bet" || type === "category_bet" || type === "provider_bet" || type === "rounds") {
    action = <Link to="/game-center" onClick={close} className={actionClass}>খেলুন</Link>;
  } else if (type === "app_download") {
    action = <button type="button" onClick={onDownload} className={actionClass}>ডাউনলোড</button>;
  } else {
    action = <button type="button" onClick={onSubmit} className={actionClass}>{pending ? "অনুমোদন দেখুন" : type === "custom" || type === "social" ? "জমা দিন" : "যাচাই করুন"}</button>;
  }

  return (
    <RewardTicketShell open={open} onOpenChange={onOpenChange} testId="reward-task-dialog" percent={percent}>
      <RewardRequirementCard
        description={description}
        action={action}
        progress={progress}
        target={target}
        percent={percent}
        label="Task requirement progress"
        extra={taskUrl ? <a href={taskUrl} target="_blank" rel="noopener noreferrer" className="mt-1.5 inline-block text-xs font-bold text-home-gold underline underline-offset-4">কাজের লিংক খুলুন</a> : null}
      />
      {task && !verified && !busy && (type === "referral" || type === "turnover" || type === "bet" || type === "category_bet" || type === "provider_bet" || type === "rounds" || depositTask) ? <button type="button" onClick={onSubmit} className="mx-auto mt-3 block text-xs font-bold text-home-gold underline underline-offset-4">অগ্রগতি আবার যাচাই করুন</button> : null}
      <RewardTaskCountdown expiresAt={task?.expires_at || customTask?.expires_at || undefined} />
      <p className="sr-only" aria-live="polite">{status}</p>
    </RewardTicketShell>
  );
}
