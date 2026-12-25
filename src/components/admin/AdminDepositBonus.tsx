import { Button } from "@/components/ui/button";
import type { DepositBonus } from "@/lib/deposit-config";

const inputClass = "w-full rounded-md border border-adm-border bg-adm-bg px-3 py-2 text-sm";

export function AdminDepositBonus({ bonus, onChange, busy, onSave }: {
  bonus: DepositBonus;
  onChange: (bonus: DepositBonus) => void;
  busy: boolean;
  onSave: () => Promise<void>;
}) {
  return <div className="space-y-4">
    <p className="rounded-lg border border-adm-border bg-adm-panel p-3 text-sm">Configure the deposit bonus preview per payment method. Wallet settlement is not enabled until the owner confirms eligibility rules. Existing deposits and balances stay unchanged.</p>
    <label className="flex items-center gap-2"><input type="checkbox" checked={bonus.enabled} onChange={e => onChange({ ...bonus, enabled: e.target.checked })} />Show bonus promotion</label>
    <div className="grid gap-3 sm:grid-cols-2">
      <label>Promotion title<input aria-label="Promotion title" className={inputClass} value={bonus.title} onChange={e => onChange({ ...bonus, title: e.target.value })} /></label>
      <label>Bonus type<select aria-label="Bonus type" className={inputClass} value={bonus.kind} onChange={e => onChange({ ...bonus, kind: e.target.value === "fixed" ? "fixed" : "percent" })}><option value="percent">Percentage (%)</option><option value="fixed">Fixed amount (BDT)</option></select></label>
      {([
        ["value", "Bonus value"], ["minimum", "Minimum deposit"], ["maximumBonus", "Maximum bonus (0 = uncapped)"], ["turnover", "Bonus turnover multiplier"],
      ] satisfies [keyof Pick<DepositBonus, "value" | "minimum" | "maximumBonus" | "turnover">, string][]).map(([field, label]) => <label key={field}>{label}<input aria-label={label} type="number" min="0" step="0.01" className={inputClass} value={bonus[field]} onChange={e => onChange({ ...bonus, [field]: Number(e.target.value) })} /></label>)}
    </div>
    <Button disabled={busy} onClick={onSave}>{busy ? "Saving..." : "Save Bonus Settings"}</Button>
  </div>;
}