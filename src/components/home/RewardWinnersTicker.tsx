import { useEffect, useState } from "react";
import rank from "@/assets/v81-rw-rank.png.asset.json";
import { maskRewardWinner, money, type RewardHistory } from "@/lib/rewards";

export function RewardWinnersTicker({ rows, accountName, reducedMotion }: { rows: RewardHistory[]; accountName: string; reducedMotion: boolean }) {
  const winners = rows.filter((row) => row.status === "completed" && row.reward_amount > 0).slice(0, 8);
  const [playing, setPlaying] = useState(false);
  const canScroll = winners.length > 0;

  useEffect(() => setPlaying(canScroll && !reducedMotion), [canScroll, reducedMotion]);

  const first = winners[0];
  const visibleRows = winners.length === 1 && first ? [first, first, first] : winners;
  const winnerName = maskRewardWinner(accountName);

  return (
    <button type="button" data-testid="reward-winners" aria-label={playing ? "উইন স্ক্রল থামান" : "উইন স্ক্রল চালান"} disabled={!canScroll} onClick={() => setPlaying((current) => !current)} className="relative mx-auto mt-3 block aspect-[610/238] w-full max-w-[366px] text-left">
      <img src={rank.url} alt="" width={610} height={238} className="pointer-events-none absolute inset-0 h-full w-full object-fill" />
      <div className="absolute inset-0 flex flex-col justify-center pl-[22%] pr-[15%]">
        {visibleRows.length > 0 ? (
          <div className="h-[66px] overflow-hidden">
            <div className="winner-ticker" style={{ animationPlayState: playing && !reducedMotion ? "running" : "paused" }}>
              {[...visibleRows, ...visibleRows].map((row, index) => (
                <div key={`${row.transaction_id}-${index}`} className="flex h-[22px] items-center justify-between gap-2 border-b border-dashed border-home-gold/40 text-xs font-bold tabular-nums">
                  <span className="min-w-0 truncate text-foreground">{winnerName}</span>
                  <span className="shrink-0 text-home-gold">{money(row.reward_amount)}</span>
                </div>
              ))}
            </div>
          </div>
        ) : <p className="text-center text-[11px] font-bold text-home-muted">No completed wins yet</p>}
      </div>
    </button>
  );
}
