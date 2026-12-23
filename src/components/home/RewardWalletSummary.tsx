import { money, REWARD_LABELS, type RewardUserSummary } from "@/lib/rewards";

export function RewardWalletSummary({ summary }: { summary: RewardUserSummary }) {
  const totals = [
    { label: "Golden Egg", value: summary.totals.egg },
    { label: "Lucky Wheel", value: summary.totals.wheel },
    { label: "Red Envelope", value: summary.totals.envelope },
  ];
  const demo = summary.account?.demo === true;
  return (
    <section aria-label="Reward wallet summary" className="mt-3 rounded-xl border border-home-gold/25 bg-home-bg/45 p-3 text-left">
      <div className="flex items-end justify-between gap-3">
        <div><p className="text-[11px] text-home-muted">Current Wallet Balance</p><p className="text-xl font-extrabold text-home-gold">{demo ? "Not a real wallet" : money(summary.account?.balance ?? 0)}</p></div>
        <div className="text-right"><p className="text-[11px] text-home-muted">Total Rewards Earned</p><p className="font-bold">{money(summary.totals.earned)}</p></div>
      </div>
      {demo ? <p className="mt-2 rounded-lg bg-home-surface/70 p-2 text-xs text-home-muted">Demo balances cannot receive or be shown as real rewards.</p> : null}
      <div className="mt-2 grid grid-cols-3 gap-1.5">
        {totals.map((item) => <div key={item.label} className="rounded-lg bg-home-surface/70 p-2 text-center"><p className="text-[10px] text-home-muted">{item.label}</p><p className="mt-0.5 text-xs font-bold">{money(item.value)}</p></div>)}
      </div>
      <div className="mt-3">
        <p className="text-xs font-bold">Recent Reward Transactions</p>
        {summary.recent.length ? <ul className="mt-2 space-y-2">{summary.recent.slice(0, 5).map((row) => (
          <li key={row.transaction_id} className="rounded-lg bg-home-surface/60 p-2.5 text-[11px]" translate="no">
            <div className="flex items-center justify-between gap-2"><span className="font-bold">{REWARD_LABELS[row.reward_type]}</span><span className="font-extrabold text-home-gold">+{money(row.reward_amount)}</span></div>
            <p className="mt-1 break-all text-home-muted">{row.transaction_id}</p>
            <div className="mt-1 grid grid-cols-2 gap-1 text-home-muted"><span>Before: {money(row.before_balance)}</span><span>After: {money(row.after_balance)}</span><span>{new Date(row.created_at).toLocaleString("bn-BD")}</span><span className="capitalize">{row.status}</span></div>
          </li>
        ))}</ul> : <p className="mt-2 text-xs text-home-muted">No reward transactions yet.</p>}
      </div>
    </section>
  );
}
