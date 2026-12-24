import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { adminPass } from "@/lib/admin-data";
import { saveRewardSettings } from "@/lib/reward-admin.functions";
import { REWARD_LABELS, rewardSettingsSchema, type RewardSettings, type RewardType } from "@/lib/rewards";
import { admBtn, admInput } from "./AdminShell";

function localDateInput(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export function AdminRewardSettings({ settings }: { settings: RewardSettings[] }) {
  const queryClient = useQueryClient();
  const saveFn = useServerFn(saveRewardSettings);
  const [drafts, setDrafts] = useState<Partial<Record<RewardType, RewardSettings>>>({});
  const [dates, setDates] = useState<Partial<Record<RewardType, string>>>({});
  useEffect(() => {
    setDrafts(Object.fromEntries(settings.map((item) => [item.reward_type, item])));
    setDates(Object.fromEntries(settings.map((item) => [item.reward_type, localDateInput(item.expires_at)])));
  }, [settings]);
  const mutation = useMutation({
    mutationFn: saveFn,
    onSuccess: (saved) => {
      setDrafts((current) => ({ ...current, [saved.reward_type]: saved }));
      toast.success("Reward settings saved");
      void queryClient.invalidateQueries({ queryKey: ["reward-settings"] });
      void queryClient.invalidateQueries({ queryKey: ["daily-rewards"] });
    },
    onError: () => toast.error("Reward settings were not saved"),
  });
  return (
    <div className="min-w-0 max-w-full space-y-4">
      {settings.map((setting) => {
        const draft = drafts[setting.reward_type] ?? setting;
        const patch = (value: Partial<RewardSettings>) => setDrafts((current) => ({ ...current, [setting.reward_type]: { ...draft, ...value } }));
        return (
          <section key={setting.reward_type} className="rounded-2xl border border-adm-border bg-adm-panel p-4 text-adm-ink">
            <h3 className="text-lg font-bold">{REWARD_LABELS[setting.reward_type]} Settings</h3>
            <div className="mt-4 rounded-xl border border-adm-border bg-adm-red-dark p-3">
              <h4 className="font-bold">Claim Eligibility & Bonus Turnover</h4>
              <p className="mt-1 text-sm text-adm-muted">Registration never pays a reward. These conditions are checked again before wallet credit. Deposit amounts are cumulative verified credits; tasks retain their separate start-time requirement.</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <Check label="Require Verified Deposit" checked={draft.require_deposit} onChange={(require_deposit) => patch({ require_deposit })} />
                <NumberField label="Minimum Verified Deposit" value={draft.minimum_deposit} onChange={(minimum_deposit) => patch({ minimum_deposit })} />
                <NumberField label="Minimum Direct Referrals" value={draft.minimum_referrals} integer onChange={(minimum_referrals) => patch({ minimum_referrals })} />
                <Check label="Only Depositor Referrals Count" checked={draft.require_depositor_referrals} onChange={(require_depositor_referrals) => patch({ require_depositor_referrals })} />
                <NumberField label="Minimum Deposit Per Referral" value={draft.referral_minimum_deposit} onChange={(referral_minimum_deposit) => patch({ referral_minimum_deposit })} />
                <NumberField label="Minimum Verified Turnover" value={draft.minimum_turnover} onChange={(minimum_turnover) => patch({ minimum_turnover })} />
                <label className="text-sm">Criteria Combination<select className={`${admInput} mt-1`} value={draft.criteria_mode} onChange={(event) => patch({ criteria_mode: rewardSettingsSchema.shape.criteria_mode.parse(event.target.value) })}><option value="all">All configured conditions</option><option value="any">Any configured condition</option></select></label>
                <NumberField label="Bonus Turnover Multiplier" value={draft.bonus_turnover_multiplier} onChange={(bonus_turnover_multiplier) => patch({ bonus_turnover_multiplier })} />
              </div>
              <p className="mt-2 text-xs text-adm-muted">0 disables an amount/count threshold. The verified-deposit switch still requires a positive successful credit. Bonus turnover applies only to new claims while Turnover Control is enabled. Wallet and task checks always apply separately.</p>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Check label="Reward Enabled" checked={draft.enabled} onChange={(enabled) => patch({ enabled })} />
              <Check label="Animation Enabled" checked={draft.animation_enabled} onChange={(animation_enabled) => patch({ animation_enabled })} />
              <Check label="Task Required" checked={draft.task_required} onChange={(task_required) => patch({ task_required })} />
              <NumberField label="Minimum Reward" value={draft.min_reward} onChange={(min_reward) => patch({ min_reward })} />
              <NumberField label="Maximum Reward" value={draft.max_reward} onChange={(max_reward) => patch({ max_reward })} />
              <NumberField label="Individual Reward (0 = random range)" value={draft.individual_reward} onChange={(individual_reward) => patch({ individual_reward })} />
              <NumberField label="Winning Probability %" value={draft.winning_probability} onChange={(winning_probability) => patch({ winning_probability })} />
              <NumberField label="Daily Claim Limit" value={draft.daily_claim_limit} integer onChange={(daily_claim_limit) => patch({ daily_claim_limit })} />
              <NumberField label="Cooldown Seconds" value={draft.cooldown_seconds} integer onChange={(cooldown_seconds) => patch({ cooldown_seconds })} />
              <label className="text-sm">User Eligibility<select className={`${admInput} mt-1`} value={draft.eligibility} onChange={(event) => patch({ eligibility: rewardSettingsSchema.shape.eligibility.parse(event.target.value) })}><option value="all">All real members</option><option value="depositors">Verified depositors</option><option value="wallet_linked">Wallet linked</option></select></label>
              <label className="text-sm">Reward Expiry<input type="datetime-local" className={`${admInput} mt-1`} value={dates[setting.reward_type] ?? ""} onChange={(event) => { setDates((current) => ({ ...current, [setting.reward_type]: event.target.value })); patch({ expires_at: event.target.value ? new Date(event.target.value).toISOString() : null }); }} /></label>
              {setting.reward_type === "egg" ? <NumberField label="Total Egg Count" value={draft.egg_count} integer onChange={(egg_count) => patch({ egg_count })} /> : null}
            </div>
            <div className="mt-5 border-t border-adm-border pt-4">
              <h4 className="font-bold">Task Management & Backend Verification</h4>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Check label="Task Enabled" checked={draft.task_enabled} onChange={(task_enabled) => patch({ task_enabled })} />
                <label className="text-sm">Task Type<select className={`${admInput} mt-1`} value={draft.task_type} onChange={(event) => patch({ task_type: rewardSettingsSchema.shape.task_type.parse(event.target.value) })}><option value="link">Link / instruction</option><option value="deposit">Completed deposit</option><option value="other">Other verified task</option></select></label>
                <label className="text-sm">Verification Method<select className={`${admInput} mt-1`} value={draft.verification_method} onChange={(event) => patch({ verification_method: rewardSettingsSchema.shape.verification_method.parse(event.target.value) })}><option value="manual_review">Administrator review</option><option value="verified_deposit">Verified deposit record</option></select></label>
                <NumberField label="Task Expiry Minutes" value={draft.task_expiry_minutes} integer onChange={(task_expiry_minutes) => patch({ task_expiry_minutes })} />
                <NumberField label="Daily Task Limit" value={draft.daily_task_limit} integer onChange={(daily_task_limit) => patch({ daily_task_limit })} />
                <TextField label="Task Title" value={draft.task_title} onChange={(task_title) => patch({ task_title })} />
                <TextField label="Task URL (HTTPS)" value={draft.task_url} onChange={(task_url) => patch({ task_url })} />
                <TextArea label="Task Description" value={draft.task_description} onChange={(task_description) => patch({ task_description })} />
                <TextArea label="Task Instructions" value={draft.task_instructions} onChange={(task_instructions) => patch({ task_instructions })} />
              </div>
            </div>
            <button type="button" className={`${admBtn} mt-4`} disabled={mutation.isPending} onClick={() => mutation.mutate({ data: { password: adminPass(), settings: draft } })}><Save className="h-4 w-4" />Save {REWARD_LABELS[setting.reward_type]}</button>
          </section>
        );
      })}
    </div>
  );
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return <label className="flex min-h-11 items-center gap-2 rounded-xl border border-adm-border bg-adm-red-dark px-3 text-sm font-bold"><input type="checkbox" className="h-5 w-5" checked={checked} onChange={(event) => onChange(event.target.checked)} />{label}</label>;
}
function NumberField({ label, value, integer = false, onChange }: { label: string; value: number; integer?: boolean; onChange: (value: number) => void }) {
  return <label className="text-sm">{label}<input type="number" min="0" step={integer ? "1" : "0.01"} className={`${admInput} mt-1`} value={value} onChange={(event) => onChange(Number(event.target.value))} /></label>;
}
function TextField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="text-sm">{label}<input className={`${admInput} mt-1`} value={value} onChange={(event) => onChange(event.target.value)} /></label>;
}
function TextArea({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="text-sm sm:col-span-2">{label}<textarea rows={3} className={`${admInput} mt-1`} value={value} onChange={(event) => onChange(event.target.value)} /></label>;
}
