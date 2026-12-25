import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ADVANCED_RULE_TYPES, ADVANCED_RULE_LABELS, newAdvancedRule, type AdvancedRewardRule } from "@/lib/advanced-reward-rules";
import { getPaymentTypesPublic } from "@/lib/payment-types.functions";
import { admInput } from "./AdminShell";

/** Additional tick-box rules share the same daily/lifetime window and all/any mode. */
export function AdminAdvancedRewardRules({ rules, onChange }: { rules: AdvancedRewardRule[]; onChange: (rules: AdvancedRewardRule[]) => void }) {
  const loadMethods = useServerFn(getPaymentTypesPublic);
  const methods = useQuery({ queryKey: ["reward-deposit-methods"], queryFn: () => loadMethods() });
  const patch = (key: string, value: Partial<AdvancedRewardRule>) => onChange(rules.map((rule) => rule.key === key ? { ...rule, ...value } : rule));
  return <div className="mt-4 border-t border-adm-border pt-4">
    <h4 className="font-bold">More Task Channels</h4>
    <p className="mt-1 text-xs text-adm-muted">Tick any extra rule below. Social/custom work waits for your approval; a link click never completes it. The amounts shown before saving are editable suggestions.</p>
    <div className="mt-3 grid gap-3 lg:grid-cols-2">
      {ADVANCED_RULE_TYPES.map((type) => {
        const rule = rules.find((item) => item.type === type);
        const manual = type === "social" || type === "custom";
        return <div key={type} className="rounded-xl border border-adm-border bg-adm-panel p-3">
          <label className="flex min-h-11 items-center gap-2 text-sm font-bold"><input type="checkbox" className="h-5 w-5 shrink-0" checked={Boolean(rule)} onChange={(event) => onChange(event.target.checked ? [...rules, newAdvancedRule(type)] : rules.filter((item) => item.type !== type))} />{ADVANCED_RULE_LABELS[type]}</label>
          {rule ? <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {!manual && type !== "free" ? <label className="text-sm">{type === "rounds" ? "Required bets" : type === "login_streak" ? "Consecutive login days" : "Required amount (৳)"}<input type="number" min="1" step={type === "rounds" || type === "login_streak" ? "1" : "0.01"} className={`${admInput} mt-1`} value={rule.target} onChange={(event) => patch(rule.key, { target: Number(event.target.value) })} /></label> : null}
            {type === "category_bet" || type === "rounds" ? <label className="text-sm">Game category{type === "rounds" ? " (optional)" : ""}<input className={`${admInput} mt-1`} value={rule.category} onChange={(event) => patch(rule.key, { category: event.target.value.trim().toLowerCase() })} placeholder="slots" /></label> : null}
            {type === "provider_bet" || type === "rounds" ? <label className="text-sm">Provider{type === "rounds" ? " (optional)" : ""}<input className={`${admInput} mt-1`} value={rule.provider} onChange={(event) => patch(rule.key, { provider: event.target.value.trim() })} placeholder="Exact provider identifier" /></label> : null}
            {type === "first_deposit" ? <label className="text-sm">Deposit channel<select className={`${admInput} mt-1`} value={rule.deposit_channel} onChange={(event) => patch(rule.key, { deposit_channel: event.target.value })}><option value="">Any verified deposit channel</option>{methods.data?.filter((method) => method.active).map((method) => <option key={method.code} value={method.code}>{method.name}</option>)}</select></label> : null}
            <label className="text-sm sm:col-span-2">Member instruction<input className={`${admInput} mt-1`} value={rule.title} onChange={(event) => patch(rule.key, { title: event.target.value })} /></label>
            {manual ? <label className="text-sm sm:col-span-2">Task link (HTTPS, optional)<input className={`${admInput} mt-1`} value={rule.url} onChange={(event) => patch(rule.key, { url: event.target.value.trim() })} placeholder="https://t.me/yourchannel" /></label> : null}
            {type === "free" ? <p className="text-xs text-adm-muted sm:col-span-2">No extra requirement. With “any one” mode this makes the reward free; with “all” mode other ticked rules still apply.</p> : null}
          </div> : null}
        </div>;
      })}
    </div>
  </div>;
}
