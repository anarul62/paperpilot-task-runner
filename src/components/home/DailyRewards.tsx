import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { DAILY_REWARD_TABS, type DailyGame } from "./daily-reward-art";
import { canClaim } from "@/lib/reward-cards";
import crown from "@/assets/v81-rw-crown.png.asset.json";
import ribbon from "@/assets/v81-rw-ribbon2.png.asset.json";
import egg from "@/assets/v81-rw-egg.png.asset.json";
import eggGlow from "@/assets/v81-rw-egg-glow2.png.asset.json";
import sparkles from "@/assets/v81-rw-sparkles.png.asset.json";
import wheel from "@/assets/v81-reward-symbol-wheel.png.asset.json";
import envelope from "@/assets/v81-rw-envelope.gif.asset.json";
import rank from "@/assets/v81-rw-rank.png.asset.json";

const EGG_ROWS = [[0, 1], [2, 3, 4], [5, 6, 7]];

/** Original reward presentation without local draws, fake winners or wallet credits. */
export function DailyRewards({ start, onClose }: { start: DailyGame; onClose: () => void }) {
  const [game, setGame] = useState(start);
  const [selectedEgg, setSelectedEgg] = useState(4);
  const index = DAILY_REWARD_TABS.findIndex((item) => item.id === game);
  const tab = DAILY_REWARD_TABS[index];
  const move = (direction: number) => {
    const next = DAILY_REWARD_TABS[(index + direction + DAILY_REWARD_TABS.length) % DAILY_REWARD_TABS.length];
    if (next) setGame(next.id);
  };
  return <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-[85] bg-background/85 backdrop-blur-sm" />
      <Dialog.Content className="fixed inset-0 z-[90] overflow-y-auto px-3 pb-6 pt-3 text-foreground outline-none">
        <div className="relative mx-auto w-full max-w-sm">
          <Dialog.Close aria-label="Close rewards" className="absolute right-0 top-2 z-10 grid h-8 w-8 place-items-center rounded-full border-2 border-home-gold text-home-gold"><X className="h-4 w-4" /></Dialog.Close>
          <div className="relative mx-auto w-64 max-w-[75%]">
            <img src={crown.url} alt="" width={256} height={128} className="mx-auto h-16 w-32 object-contain" />
            <div className="relative -mt-3"><img src={ribbon.url} alt="" width={512} height={128} className="h-16 w-full object-contain" /><Dialog.Title className="absolute inset-0 flex items-center justify-center text-sm font-extrabold">Rewards</Dialog.Title></div>
          </div>
          <div className="mt-2 flex items-center justify-center gap-3" role="group" aria-label="Daily reward games">
            <button type="button" aria-label="Previous reward" onClick={() => move(-1)} className="h-8 w-6 text-home-gold"><ChevronLeft /></button>
            {DAILY_REWARD_TABS.map((item) => <button key={item.id} type="button" aria-label={item.label} aria-pressed={game === item.id} onClick={() => setGame(item.id)} className={`h-12 w-16 border-b-2 p-0 ${game === item.id ? "border-home-gold" : "border-transparent opacity-60"}`}><img src={item.icon} alt="" width={64} height={48} className="h-full w-full object-contain" /></button>)}
            <button type="button" aria-label="Next reward" onClick={() => move(1)} className="h-8 w-6 text-home-gold"><ChevronRight /></button>
          </div>
          <h2 className="mt-2 text-center text-sm font-extrabold text-home-gold">{tab?.title}</h2>
          <Dialog.Description className="mx-auto mt-3 max-w-xs rounded-xl border border-home-gold/30 bg-home-surface/80 p-2.5 text-center text-xs text-home-muted">Rewards are awaiting verified settlement. No prize can be claimed or added to your balance yet.</Dialog.Description>
          <div className="relative mt-4 flex min-h-[260px] items-center justify-center">
            {game === "egg" ? <div className="relative flex flex-col items-center">
              <img src={sparkles.url} alt="" width={320} height={320} className="pointer-events-none absolute inset-0 h-full w-full scale-125 object-contain opacity-80" />
              {EGG_ROWS.map((row) => <div key={row.join("-")} className="relative -mt-2 flex gap-2 first:mt-0">{row.map((value) => <button key={value} type="button" aria-label={`Golden egg ${value + 1}`} aria-pressed={selectedEgg === value} onClick={() => setSelectedEgg(value)} className={`relative h-[94px] w-[72px] rounded-xl transition active:scale-95 ${selectedEgg === value ? "ring-2 ring-home-gold" : ""}`}>
                <img src={eggGlow.url} alt="" width={72} height={94} className="absolute inset-0 h-full w-full scale-110 object-contain" /><img src={egg.url} alt="Golden egg" width={72} height={94} className="relative h-full w-full object-contain drop-shadow-lg" />
              </button>)}</div>)}
            </div> : null}
            {game === "wheel" ? <div className="relative aspect-square w-[min(84vw,320px)]"><img src={wheel.url} alt="Prize wheel" width={320} height={320} className="h-full w-full object-contain" /><span aria-hidden="true" className="absolute left-1/2 -top-1 h-8 w-6 -translate-x-1/2 bg-home-gold [clip-path:polygon(0_0,100%_0,50%_100%)]" /><button type="button" aria-label="Spin" disabled={!canClaim()} className="absolute left-1/2 top-1/2 h-[22%] w-[22%] -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-home-gold bg-home-surface font-extrabold text-home-gold disabled:cursor-not-allowed">GO</button></div> : null}
            {game === "envelope" ? <img src={envelope.url} alt="Red envelope" width={288} height={288} className="h-72 w-72 object-contain" /> : null}
          </div>
          <button type="button" disabled={!canClaim()} className="mx-auto mt-2 block w-56 rounded-full bg-linear-to-b from-home-gold to-home-gold/70 py-2 text-sm font-extrabold text-home-bg disabled:cursor-not-allowed disabled:opacity-60">Claim unavailable</button>
          <div className="relative mt-3 flex aspect-[610/238] flex-col justify-center px-[20%] text-center">
            <img src={rank.url} alt="" width={610} height={238} className="absolute inset-0 h-full w-full object-contain" />
            <p className="relative text-xs font-bold text-home-gold">Verified prize records pending</p>
          </div>
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
