import type { DailyGame } from "./daily-reward-art";
import egg from "@/assets/v81-rw-egg.png.asset.json";
import eggGlow from "@/assets/v81-rw-egg-glow2.png.asset.json";
import eggBroken from "@/assets/v81-rw-egg-broken.png.asset.json";
import hammer from "@/assets/v81-rw-hammer.png.asset.json";
import sparkles from "@/assets/v81-rw-sparkles.png.asset.json";
import wheel from "@/assets/v81-reward-symbol-wheel.png.asset.json";
import envelope from "@/assets/v81-rw-envelope.gif.asset.json";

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
}: {
  game: DailyGame;
  eggCount: number;
  selectedEgg: number | null;
  phase: RewardPhase;
  canSelectEgg: boolean;
  rotation: number;
  animated: boolean;
  onEggSelect: (index: number) => void;
}) {
  const playing = phase !== "idle";
  return (
    <div className="reward-game-visual relative mt-4 flex min-h-[260px] items-center justify-center">
      {game === "egg" ? (
        <div className="relative flex flex-col items-center">
          <img src={sparkles.url} alt="" width={320} height={320} className={`pointer-events-none absolute inset-0 h-full w-full scale-125 object-contain ${animated ? "egg-glow" : "opacity-70"}`} />
          {eggRows(eggCount).map((row) => (
            <div key={row.join("-")} className="relative -mt-2 flex gap-2 first:mt-0">
              {row.map((value) => {
                const cracking = selectedEgg === value && playing;
                return (
                  <button key={value} type="button" aria-label={`Golden egg ${value + 1}`} aria-pressed={selectedEgg === value} disabled={!canSelectEgg || phase === "playing"} onClick={() => onEggSelect(value)} className="relative h-[94px] w-[72px] transition active:scale-95 disabled:cursor-not-allowed">
                    <img src={eggGlow.url} alt="" width={72} height={94} style={{ animationDelay: `${value * 0.2}s` }} className={`absolute inset-0 m-auto h-full w-full scale-[1.2] object-contain ${animated ? "egg-glow" : ""}`} />
                    {cracking ? (
                      <span data-testid="egg-cracking" className="absolute inset-0" aria-hidden="true">
                        <img src={egg.url} alt="" width={72} height={94} className={`absolute inset-0 h-full w-full object-contain brightness-75 ${animated && phase === "playing" ? "egg-shake" : ""}`} />
                        <img src={eggBroken.url} alt="" width={93} height={74} className="absolute left-1/2 top-[8%] w-[85%] -translate-x-1/2 object-contain" />
                        {animated && phase === "playing" ? <img src={hammer.url} alt="" width={86} height={67} className="egg-hammer absolute -right-5 -top-3 w-14 object-contain" /> : null}
                      </span>
                    ) : (
                      <img src={egg.url} alt="Golden egg" width={72} height={94} style={{ animationDelay: `${value * 0.25}s` }} className={`relative h-full w-full object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.6)] ${animated ? "egg-sway" : ""}`} />
                    )}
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
