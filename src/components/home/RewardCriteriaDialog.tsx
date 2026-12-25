import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { money } from "@/lib/rewards";
import { requirementsPercent, turnoverProgress, type RewardCriteria, type RewardRequirement } from "@/lib/turnover";
import { RewardRequirementCard, RewardTicketShell, ticketActionClass as actionClass, ticketNumber } from "./RewardTicketShell";

const gold = "font-bold text-home-gold";

function describe(row: RewardRequirement): ReactNode {
  switch (row.key) {
    case "deposit": return row.amount > 0
      ? <>আমানত পরিমাণ - যেহেতু টিকিটের দাবি ≥ <span className={gold}>৳ {ticketNumber(row.amount)}</span></>
      : "টিকিট দাবি করতে একটি সফল আমানত করুন";
    case "app_download": return "অ্যাপ ডাউনলোড করুন — এটি একবারই করতে হবে";
    case "referrals": return `আপনার রেফারেল লিংকে নতুন সদস্য ≥ ${ticketNumber(row.target)} জন`;
    case "valid_referrals": return row.amount > 0
      ? <>রেফারেল সদস্য ≥ {ticketNumber(row.target)} জন; প্রতিজনের আমানত ≥ <span className={gold}>{money(row.amount)}</span></>
      : `রেফারেল সদস্য ≥ ${ticketNumber(row.target)} জন; প্রতিজনের একটি সফল আমানত`;
    case "turnover": return <>গেম টার্নওভার - টিকিটের দাবি ≥ <span className={gold}>{money(row.target)}</span></>;
    case "bet": return <>বেটের পরিমাণ - টিকিটের দাবি ≥ <span className={gold}>{money(row.target)}</span></>;
    case "category_bet": return row.title || `নির্ধারিত গেম-ক্যাটাগরিতে ${money(row.target)} বেট সম্পন্ন করুন`;
    case "provider_bet": return row.title || `নির্ধারিত প্রোভাইডারে ${money(row.target)} বেট সম্পন্ন করুন`;
    case "rounds": return row.title || `নির্ধারিত গেমে ${ticketNumber(row.target)}টি বেট সম্পন্ন করুন`;
    case "login_streak": return row.title || `টানা ${ticketNumber(row.target)} দিন লগইন করুন`;
    case "first_deposit": return row.title || `প্রথম আমানত কমপক্ষে ${money(row.target)} করুন`;
    case "social": return row.title || "নির্ধারিত সোশ্যাল চ্যানেলে যোগ দিয়ে অনুমোদনের জন্য জমা দিন";
    case "custom": return row.title || "নির্ধারিত কাজ সম্পন্ন করে অনুমোদনের জন্য জমা দিন";
    case "free": return "ফ্রি পুরস্কার";
    default: return "উত্তোলনের ওয়ালেট যুক্ত করুন";
  }
}

/** Opens when Claim is tapped before the general claim rules are met; nothing is credited here. */
export function RewardCriteriaDialog({ open, criteria, downloading, reviewing, onReview, onOpenChange, onDownload }: {
  open: boolean;
  criteria: RewardCriteria;
  downloading: boolean;
  reviewing: boolean;
  onReview: (key: string) => void;
  onOpenChange: (open: boolean) => void;
  onDownload: () => void;
}) {
  const close = () => onOpenChange(false);
  const action = (row: RewardRequirement): ReactNode => {
    if (row.done) return <span className={`${actionClass} opacity-70`}>সম্পন্ন</span>;
    switch (row.key) {
      case "first_deposit":
      case "deposit": return <Link to="/deposit" onClick={close} className={actionClass}>জমা</Link>;
      case "referrals":
      case "valid_referrals": return <Link to="/invite-friends" onClick={close} className={actionClass}>আমন্ত্রণ</Link>;
      case "turnover":
      case "category_bet":
      case "provider_bet":
      case "rounds":
      case "bet": return <Link to="/game-center" onClick={close} className={actionClass}>খেলুন</Link>;
      case "app_download": return <button type="button" disabled={downloading} onClick={onDownload} className={actionClass}>{downloading ? "অপেক্ষা করুন…" : "ডাউনলোড"}</button>;
      case "social":
      case "custom": return <button type="button" disabled={reviewing} onClick={() => onReview(row.rule_key)} className={actionClass}>জমা দিন</button>;
      case "login_streak": return <span className={`${actionClass} opacity-70`}>লগইন</span>;
      default: return <Link to="/link-withdrawal" onClick={close} className={actionClass}>যুক্ত করুন</Link>;
    }
  };
  const rules = criteria.requirements.filter((row) => row.key !== "wallet");
  const wallet = criteria.requirements.filter((row) => row.key === "wallet");
  const percent = criteria.eligible ? 100 : Math.min(requirementsPercent(rules, criteria.mode), wallet.some((row) => !row.done) ? 99 : 100);
  return (
    <RewardTicketShell open={open} onOpenChange={onOpenChange} testId="reward-criteria-dialog" percent={percent}>
      {criteria.requirements.map((row) => (
        <RewardRequirementCard key={row.rule_key || row.key} description={describe(row)} action={action(row)} progress={row.progress} target={row.target} percent={row.done ? 100 : turnoverProgress(row.target, row.progress)} label={`${row.key} progress`} extra={row.url ? <a href={row.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-xs font-bold text-home-gold underline">কাজের লিংক খুলুন</a> : null} />
      ))}
      <p className="mx-auto mt-3 max-w-xs text-center text-xs text-foreground/85">
        {rules.length > 1 ? (criteria.mode === "any" ? "যেকোনো একটি শর্ত পূরণ করলেই হবে। " : "সব শর্ত পূরণ করতে হবে। ") : ""}
        {criteria.period === "daily" ? "এই শর্তগুলো প্রতিদিন নতুন করে শুরু হয়।" : ""}
      </p>
      {criteria.eligible ? <button type="button" onClick={close} className={`${actionClass} mx-auto mt-3 flex`}>পুরস্কার নিন</button> : null}
    </RewardTicketShell>
  );
}
