import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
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
    <div data-testid="reward-winners" className="relative mx-auto mt-3 aspect-[610/238] w-full max-w-[366px]">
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
      {canScroll ? (
        <button type="button" aria-label={playing ? "Pause win scroll" : "Play win scroll"} title={playing ? "Pause win scroll" : "Play win scroll"} onClick={() => setPlaying((current) => !current)} className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full border border-home-gold/40 bg-background/75 text-home-gold shadow-sm">
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </button>
      ) : null}
    </div>
  );
}
