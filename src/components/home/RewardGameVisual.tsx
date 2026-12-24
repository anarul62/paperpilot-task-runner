import type { DailyGame } from "./daily-reward-art";
import egg from "@/assets/source-golden-egg-whole.webp.asset.json";
import cushion from "@/assets/source-golden-egg-cushion.webp.asset.json";
import { useEggReveal } from "./use-egg-reveal";
import { money } from "@/lib/rewards";
import eggBroken from "@/assets/source-golden-egg-broken.webp.asset.json";
import hammer from "@/assets/source-golden-hammer.webp.asset.json";
import sparkles from "@/assets/v81-rw-sparkles.png.asset.json";
import wheel from "@/assets/v81-reward-symbol-wheel.png.asset.json";
import envelope from "@/assets/source-card-claim.gif.asset.json";

export type RewardPhase = "idle" | "playing" | "revealed";
const COINS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

function eggRows(count: number): number[][] {
  const rows: number[][] = [];
  let cursor = 0;
  let row = 0;
  while (cursor < count) {
    const size = Math.min([2, 3, 3][row % 3] ?? 3, count - cursor);
    rows.push(Array.from({ length: size }, (_, index) => cursor + index));
    cursor += size;
    row += 1;
  }
  return rows;
}

function CoinExplosion({ show }: { show: boolean }) {
  if (!show) return null;
  return <div aria-hidden="true" className="reward-coin-field">{COINS.map((coin) => <span key={coin} className={`reward-coin reward-coin-${coin}`}>৳</span>)}</div>;
}

export function RewardGameVisual({
  game,
  eggCount,
  selectedEgg,
  phase,
  canSelectEgg,
  rotation,
  animated,
  onEggSelect,
  rewardAmount,
}: {
  game: DailyGame;
  eggCount: number;
  selectedEgg: number | null;
  phase: RewardPhase;
  canSelectEgg: boolean;
  rotation: number;
  animated: boolean;
  onEggSelect: (index: number) => void;
  rewardAmount?: number;
}) {
  const playing = phase !== "idle";
  const reveal = useEggReveal(game === "egg" && playing && rewardAmount !== undefined, selectedEgg, eggCount, animated);
  return (
    <div className="reward-game-visual relative mt-4 flex min-h-[260px] items-center justify-center">
      {game === "egg" ? (
        <div className="relative flex flex-col items-center">
          <img src={sparkles.url} alt="" width={320} height={320} className={`pointer-events-none absolute inset-0 h-full w-full scale-125 object-contain ${animated ? "egg-glow" : "opacity-70"}`} />
          {eggRows(eggCount).map((row) => (
            <div key={row.join("-")} className="relative -mt-2 flex gap-2 first:mt-0">
              {row.map((value) => {
                const isOpen = reveal.opened.includes(value);
                const isWinner = isOpen && selectedEgg === value;
                return (
                  <button key={value} type="button" aria-label={`Golden egg ${value + 1}`} aria-pressed={selectedEgg === value} disabled={!canSelectEgg} onClick={() => onEggSelect(value)} className="relative h-[min(12.5dvh,112px)] w-[104px] max-w-[29vw] shrink-0 active:scale-95 disabled:cursor-not-allowed">
                    <img src={cushion.url} alt="" width={104} height={112} className="pointer-events-none absolute inset-0 h-full w-full object-contain" />
                    <img data-testid={isOpen ? `egg-open-${value}` : undefined} src={isOpen ? eggBroken.url : egg.url} alt="" width={104} height={112} className={`pointer-events-none absolute inset-0 h-full w-full object-contain ${animated ? isOpen ? "source-egg-shake" : "source-egg-bob" : ""} ${isWinner ? "drop-shadow-[0_0_14px_rgba(255,210,80,0.9)]" : isOpen ? "brightness-75" : "drop-shadow-[0_0_12px_rgba(255,190,60,0.5)]"}`} />
                    {isWinner && rewardAmount !== undefined ? <span translate="no" className="source-egg-amount pointer-events-none absolute left-1/2 top-[30%] z-10 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-home-hot px-1.5 text-[15px] font-extrabold text-home-gold ring-2 ring-home-gold">{money(rewardAmount)}</span> : null}
                    {reveal.hitting && selectedEgg === value ? <img data-testid="egg-hammer" src={hammer.url} alt="" width={65} height={65} className="source-egg-hammer pointer-events-none absolute -right-[18%] -top-[22%] z-20 w-[62%] origin-bottom-right" /> : null}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      ) : null}
      {game === "wheel" ? (
        <div className="relative aspect-square w-[min(84vw,320px)]">
          <img src={wheel.url} alt="Prize wheel" width={320} height={320} style={{ transform: `rotate(${rotation}deg)` }} className="wheel-symbol-face h-full w-full object-contain" />
          <span aria-hidden="true" className="absolute left-1/2 -top-1 h-8 w-6 -translate-x-1/2 bg-home-gold [clip-path:polygon(0_0,100%_0,50%_100%)]" />
          <span className="pointer-events-none absolute left-1/2 top-1/2 grid h-[22%] w-[22%] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-4 border-home-gold bg-home-surface text-sm font-extrabold text-home-gold">{playing ? "···" : "GO"}</span>
          <CoinExplosion show={playing && animated} />
        </div>
      ) : null}
      {game === "envelope" ? (
        <div className="relative">
          <img src={envelope.url} alt="Red envelope" width={288} height={288} className={`h-72 w-72 object-contain ${playing && animated ? "reward-envelope-open" : ""}`} />
          <CoinExplosion show={playing && animated} />
        </div>
      ) : null}
    </div>
  );
}
