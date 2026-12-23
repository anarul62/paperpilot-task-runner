import { RewardHistoryDialog } from "./RewardHistoryDialog";
import { money, type RewardUserSummary } from "@/lib/rewards";

export function RewardWalletSummary({ summary }: { summary: RewardUserSummary }) {
  const totals = [
    { label: "Golden Egg", value: summary.totals.egg },
    { label: "Lucky Wheel", value: summary.totals.wheel },
    { label: "Red Envelope", value: summary.totals.envelope },
  ];
  const demo = summary.account?.demo === true;

  return (
    <section aria-label="Reward wallet summary" data-testid="reward-earnings-summary" className="reward-light-glass mt-3 rounded-2xl p-3.5 text-left text-foreground">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-home-muted">Total Rewards Earned</p>
          <p className="mt-1 text-2xl font-extrabold text-home-gold">{money(summary.totals.earned)}</p>
        </div>
        <RewardHistoryDialog rows={summary.recent} />
      </div>
      {demo ? (
        <p className="mt-2 rounded-lg bg-background/35 p-2 text-xs text-home-muted">
          Demo balances cannot receive or be shown as real rewards.
        </p>
      ) : null}
      <div className="mt-3 grid grid-cols-3 gap-2">
        {totals.map((item) => (
          <div key={item.label} className="min-w-0 rounded-xl border border-foreground/10 bg-background/30 px-1.5 py-2.5 text-center backdrop-blur-sm">
            <p className="truncate text-[10px] text-home-muted">{item.label}</p>
            <p className="mt-1 text-xs font-bold sm:text-sm">{money(item.value)}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
