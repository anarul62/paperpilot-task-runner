import { Copy, LayoutGrid, Wallet } from "lucide-react";

export type ProofEntry = {
  order: string;
  amount: number;
  time: string;
};

/**
 * Renders a "Withdrawal history" screenshot look-alike used as the proof image
 * of a live withdrawal post. It can hold one, two or three withdrawals.
 */
export function FakeWithdrawalProof({ entries }: { entries: ProofEntry[] }) {
  return (
    <div className="overflow-hidden rounded-xl border border-[oklch(0.9_0.004_250)] bg-[oklch(0.96_0.002_250)]">
      <div className="bg-dep-card px-3 py-2 text-center text-[13px] font-extrabold text-dep-text">
        Withdrawal history
      </div>

      <div className="space-y-2 p-2">
        <div className="grid grid-cols-2 gap-2">
          <span className="flex items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[oklch(0.65_0.16_155)] to-[oklch(0.72_0.17_158)] py-1.5 text-[11px] font-extrabold text-white">
            <LayoutGrid className="h-3.5 w-3.5" /> All
          </span>
          <span className="flex items-center justify-center gap-1.5 rounded-full bg-dep-card py-1.5 text-[11px] font-extrabold text-dep-muted">
            <Wallet className="h-3.5 w-3.5 text-rec-blue" /> E-Wallet
          </span>
        </div>

        {entries.map((e) => (
          <div key={e.order} className="rounded-xl bg-dep-card p-2.5">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-[oklch(0.62_0.19_22)] px-2.5 py-1 text-[10px] font-extrabold text-white">
                Withdraw
              </span>
              <span className="text-[11px] font-extrabold text-rec-green">Success</span>
            </div>
            <dl className="mt-2 space-y-1 border-t border-[oklch(0.93_0.004_250)] pt-2 text-[10px]">
              <div className="flex items-center justify-between">
                <dt className="text-dep-muted">Balance</dt>
                <dd className="font-extrabold text-[oklch(0.72_0.17_60)]">
                  ৳
                  {e.amount.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-dep-muted">Type</dt>
                <dd className="font-semibold">E-Wallet</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-dep-muted">Time</dt>
                <dd className="font-semibold">{e.time}</dd>
              </div>
              <div className="flex items-center justify-between gap-1">
                <dt className="text-dep-muted">Order number</dt>
                <dd className="flex min-w-0 items-center gap-1 font-semibold">
                  <span className="truncate">{e.order}</span>
                  <Copy className="h-3 w-3 shrink-0 text-dep-muted" />
                </dd>
              </div>
            </dl>
          </div>
        ))}
      </div>
    </div>
  );
}
