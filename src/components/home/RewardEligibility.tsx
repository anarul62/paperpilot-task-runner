import { Link } from "@tanstack/react-router";
import type { RewardSettings } from "@/lib/rewards";
import { money } from "@/lib/rewards";
import type { RewardCriteria } from "@/lib/turnover";

export function RewardEligibility({ settings, criteria }: { settings: RewardSettings; criteria: RewardCriteria }) {
  return <section aria-label="Claim requirements" className="mx-auto mt-3 max-w-xs rounded-xl border border-home-gold/30 bg-home-surface p-3 text-xs text-foreground">
    <h3 className="font-bold text-home-gold">ক্লেইমের শর্ত</h3>
    <p className="mt-1">{criteria.mode === "all" ? "সব নির্ধারিত শর্ত পূরণ করতে হবে।" : "নির্ধারিত শর্তগুলোর যেকোনো একটি পূরণ করুন।"} টাস্ক ও ওয়ালেটের শর্ত আলাদাভাবে প্রযোজ্য।</p>
    {settings.require_deposit || settings.minimum_deposit > 0 || settings.eligibility === "depositors" ? <p className="mt-2">যাচাইকৃত ডিপোজিট: {money(criteria.deposit)} / {settings.minimum_deposit > 0 ? money(settings.minimum_deposit) : "একটি সফল ডিপোজিট"}</p> : null}
    {settings.minimum_referrals > 0 ? <p className="mt-1">{settings.require_depositor_referrals ? "ডিপোজিটকারী ইনভাইট" : "সরাসরি ইনভাইট"}: {criteria.referrals} / {settings.minimum_referrals}{settings.require_depositor_referrals && settings.referral_minimum_deposit > 0 ? ` (প্রতি জন ${money(settings.referral_minimum_deposit)})` : ""}</p> : null}
    {settings.minimum_turnover > 0 ? <p className="mt-1">যাচাইকৃত টার্নওভার: {money(criteria.turnover)} / {money(settings.minimum_turnover)}</p> : null}
    <p className={`mt-2 font-bold ${criteria.eligible ? "text-home-gold" : "text-home-muted"}`}>{criteria.eligible ? "শর্ত পূরণ হয়েছে—ক্লেইমে আবার যাচাই হবে।" : "শর্ত পূরণ না হলে টাকা যোগ হবে না।"}</p>
    {!criteria.eligible ? <div className="mt-2 flex flex-wrap gap-2">
      {criteria.missing.includes("deposit") ? <Link to="/deposit" className="rounded-lg bg-home-gold px-3 py-2 font-bold text-home-bg">ডিপোজিট করুন</Link> : null}
      {criteria.missing.includes("referrals") ? <Link to="/invite-friends" className="rounded-lg bg-home-gold px-3 py-2 font-bold text-home-bg">ইনভাইট করুন</Link> : null}
    </div> : null}
  </section>;
}