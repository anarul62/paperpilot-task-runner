import type { ReactNode } from "react";
import { rewardSettingsSchema, type RewardSettings } from "@/lib/rewards";
import { admInput } from "./AdminShell";
import { AdminAdvancedRewardRules } from "./AdminAdvancedRewardRules";

type Patch = (value: Partial<RewardSettings>) => void;

function Rule({ label, hint, checked, onToggle, children }: { label: string; hint: string; checked: boolean; onToggle: (checked: boolean) => void; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-adm-border bg-adm-panel p-3">
      <label className="flex min-h-11 items-center gap-2 text-sm font-bold"><input type="checkbox" className="h-5 w-5 shrink-0" checked={checked} onChange={(event) => onToggle(event.target.checked)} />{label}</label>
      <p className="mt-1 text-xs text-adm-muted">{hint}</p>
      {checked && children ? <div className="mt-2 grid gap-2 sm:grid-cols-2">{children}</div> : null}
    </div>
  );
}

function Amount({ label, value, integer = false, onChange }: { label: string; value: number; integer?: boolean; onChange: (value: number) => void }) {
  return <label className="text-sm">{label}<input type="number" min="0" step={integer ? "1" : "0.01"} className={`${admInput} mt-1`} value={value} onChange={(event) => onChange(Number(event.target.value))} /></label>;
}

/** Tick a rule and save: it then applies to every member claiming this reward. */
export function AdminRewardCriteria({ draft, patch }: { draft: RewardSettings; patch: Patch }) {
  const depositOn = draft.require_deposit || draft.minimum_deposit > 0;
  const referralOn = draft.minimum_referrals > 0;
  return (
    <div className="mt-4 rounded-xl border border-adm-border bg-adm-red-dark p-3">
      <h4 className="font-bold">Claim Rules for All Members</h4>
      <p className="mt-1 text-sm text-adm-muted">Tick the rules a member must complete before this reward pays, then save. Registration alone never pays. Every rule is checked again on the server before the wallet is credited. Personal UID tasks keep these rules unless you enable the override below.</p>
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <Rule label="Deposit required" hint="The member needs verified deposits of at least this amount. 0 = any successful deposit." checked={depositOn} onToggle={(on) => patch(on ? { require_deposit: true } : { require_deposit: false, minimum_deposit: 0 })}>
          <Amount label="Required deposit amount (৳)" value={draft.minimum_deposit} onChange={(minimum_deposit) => patch({ minimum_deposit })} />
        </Rule>
        <Rule label="App download (one time)" hint="Asked once per member, never again on later days. An accepted install or configured APK download is recorded. Cancelling or seeing instructions does not count; APK installation itself cannot be confirmed." checked={draft.require_app_download} onToggle={(require_app_download) => patch({ require_app_download })} />
        <Rule label="Referral required" hint="The member must invite this many new members with their own link." checked={referralOn} onToggle={(on) => patch(on ? { minimum_referrals: Math.max(draft.minimum_referrals, 1) } : { minimum_referrals: 0, require_depositor_referrals: false, referral_minimum_deposit: 0 })}>
          <Amount label="Required referrals" integer value={draft.minimum_referrals} onChange={(minimum_referrals) => patch({ minimum_referrals })} />
          <label className="flex min-h-11 items-center gap-2 text-sm font-bold sm:col-span-2"><input type="checkbox" className="h-5 w-5 shrink-0" checked={draft.require_depositor_referrals} onChange={(event) => patch(event.target.checked ? { require_depositor_referrals: true } : { require_depositor_referrals: false, referral_minimum_deposit: 0 })} />Valid referral only — the invited member must deposit</label>
          {draft.require_depositor_referrals ? <Amount label="Deposit required per referral (৳)" value={draft.referral_minimum_deposit} onChange={(referral_minimum_deposit) => patch({ referral_minimum_deposit })} /> : null}
        </Rule>
        <Rule label="Turnover complete" hint="Verified game turnover the member must reach (after category percentages)." checked={draft.minimum_turnover > 0} onToggle={(on) => patch({ minimum_turnover: on ? Math.max(draft.minimum_turnover, 100) : 0 })}>
          <Amount label="Required turnover (৳)" value={draft.minimum_turnover} onChange={(minimum_turnover) => patch({ minimum_turnover })} />
        </Rule>
        <Rule label="Daily bet complete" hint="Total verified bet amount the member must place." checked={draft.minimum_bet > 0} onToggle={(on) => patch({ minimum_bet: on ? Math.max(draft.minimum_bet, 100) : 0 })}>
          <Amount label="Required bet amount (৳)" value={draft.minimum_bet} onChange={(minimum_bet) => patch({ minimum_bet })} />
        </Rule>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="text-sm">Rules Reset<select className={`${admInput} mt-1`} value={draft.criteria_period} onChange={(event) => patch({ criteria_period: rewardSettingsSchema.shape.criteria_period.parse(event.target.value) })}><option value="daily">Every day (with the daily claim reset)</option><option value="lifetime">Never — count all-time records</option></select></label>
        <label className="text-sm">When several rules are ticked<select className={`${admInput} mt-1`} value={draft.criteria_mode} onChange={(event) => patch({ criteria_mode: rewardSettingsSchema.shape.criteria_mode.parse(event.target.value) })}><option value="all">Member must complete all of them</option><option value="any">Any one of them is enough</option></select></label>
        <Amount label="Bonus Turnover Multiplier" value={draft.bonus_turnover_multiplier} onChange={(bonus_turnover_multiplier) => patch({ bonus_turnover_multiplier })} />
      </div>
      <label className="mt-3 flex min-h-11 items-center gap-2 text-sm font-bold"><input type="checkbox" className="h-5 w-5 shrink-0" checked={draft.personal_task_override} onChange={(event) => patch({ personal_task_override: event.target.checked })} />Personal UID task replaces general claim rules</label>
      <label className="mt-3 block text-sm">Reward Repeat<select className={`${admInput} mt-1`} value={draft.claim_repeat_mode} onChange={(event) => patch({ claim_repeat_mode: rewardSettingsSchema.shape.claim_repeat_mode.parse(event.target.value) })}><option value="daily">Every day (daily limit applies)</option><option value="once">One time per member</option></select></label>
      <AdminAdvancedRewardRules rules={draft.advanced_rules} onChange={(advanced_rules) => patch({ advanced_rules })} />
      <p className="mt-2 text-xs text-adm-muted">Daily rules count only today's deposits, referrals, turnover and bets, so they must be completed again each day. App download is the exception. Bonus turnover applies only to new claims while Turnover Control is enabled.</p>
    </div>
  );
}
