import { useEffect, useState } from "react";
import crown1 from "@/assets/v81-restored-public-promo-icons-crown1.webp.asset.json";
import crown2 from "@/assets/v81-restored-public-promo-icons-crown2.webp.asset.json";
import crown3 from "@/assets/v81-restored-public-promo-icons-crown3.webp.asset.json";
import place1 from "@/assets/v81-restored-public-promo-icons-place1.webp.asset.json";
import place2 from "@/assets/v81-restored-public-promo-icons-place2.webp.asset.json";
import place3 from "@/assets/v81-restored-public-promo-icons-place3.webp.asset.json";
import stage from "@/assets/v81-restored-public-promo-icons-rank-stage.webp.asset.json";
import trophy from "@/assets/v81-restored-public-promo-icons-trophy.png.asset.json";
import winner from "@/assets/v81-restored-public-promo-icons-winner.gif.asset.json";
import avatar1 from "@/assets/promotion-character-1.png.asset.json";
import avatar2 from "@/assets/promotion-character-2.png.asset.json";
import avatar4 from "@/assets/promotion-character-4.png.asset.json";
import avatar6 from "@/assets/promotion-character-6.png.asset.json";

const AVATARS = [avatar1.url, avatar2.url, avatar4.url, avatar6.url];
const DEMO_LEADERS = [
  { uid: "438", game: "বেকারাত", amount: "139,190" },
  { uid: "998", game: "PLINKO", amount: "131,499" },
  { uid: "937", game: "স্লট", amount: "119,266" },
  { uid: "232", game: "বিমানচালক", amount: "67,967" },
  { uid: "132", game: "স্লট", amount: "66,420" },
];
const DEMO_RECENT = [
  { uid: "627", game: "বিমানচালক", amount: "11,977" },
  { uid: "552", game: "স্লট", amount: "35,484" },
  { uid: "157", game: "স্লট", amount: "48,390" },
  { uid: "207", game: "PLINKO", amount: "19,491" },
  { uid: "642", game: "স্লট", amount: "20,982" },
  { uid: "792", game: "ক্র্যাশ", amount: "42,643" },
  { uid: "823", game: "PLINKO", amount: "30,240" },
  { uid: "316", game: "MINES", amount: "8,650" },
];

function DemoNotice() {
  return <span className="ml-auto shrink-0 rounded-full border border-home-gold/30 px-2 py-0.5 text-[10px] font-normal text-home-muted">নমুনা</span>;
}

const PLACES = [
  { rank: 2, crown: crown2.url, badge: place2.url, left: "1%", width: "29%", top: "44%" },
  { rank: 1, crown: crown1.url, badge: place1.url, left: "30.5%", width: "39%", top: "21%" },
  { rank: 3, crown: crown3.url, badge: place3.url, left: "70%", width: "29%", top: "44%" },
];

/** Archive artwork is always visible, without inventing player identities or prizes. */
export function WinnerLeaderboard({ demo = false }: { demo?: boolean }) {
  return (
    <section className="mt-5" aria-label="Winner leaderboard">
      <h2 className="flex items-center gap-2 text-[16px] font-bold">
        <img src={trophy.url} alt="" width={24} height={24} loading="lazy" className="h-6 w-6 object-contain" />
        টপ উইনার লিডারবোর্ড
        {demo && <DemoNotice />}
      </h2>
      <div className="relative mt-16 aspect-[1920/683] w-full" data-testid="winner-podium">
        <img src={stage.url} alt="উইনার পুরস্কারের মঞ্চ" width={1920} height={683} loading="lazy" className="pointer-events-none absolute inset-0 h-full w-full object-contain" />
        {PLACES.map((place) => (
          <div key={place.rank} className="absolute flex flex-col items-center" style={{ left: place.left, width: place.width, top: place.top, bottom: "16%" }}>
            <div className="absolute flex flex-col items-center" style={{ bottom: place.rank === 1 ? "calc(100% - 12px)" : "calc(100% - 6px)" }}>
              <div className="relative">
                <img src={place.crown} alt="" width={48} height={32} loading="lazy" className="absolute -top-5 left-1/2 h-6 w-10 -translate-x-1/2 -rotate-12 object-contain" />
                <div className={`grid place-items-center rounded-full border-2 border-home-gold bg-home-surface ${place.rank === 1 ? "h-14 w-14" : "h-12 w-12"}`}>
                  <img src={AVATARS[place.rank - 1] ?? avatar1.url} alt={`লিডারবোর্ড চরিত্র ${place.rank}`} width={112} height={112} loading="lazy" className="h-full w-full rounded-full object-cover" />
                </div>
              </div>
              <img src={place.badge} alt={`NO${place.rank}`} width={48} height={20} loading="lazy" className="-mt-2 h-4 w-12 object-contain" />
            </div>
            <div className="mt-auto flex flex-col items-center gap-0.5">
              {demo && <span className="text-[11px] font-bold">UID***{DEMO_LEADERS[place.rank - 1]?.uid}</span>}
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-home-gold">{demo ? `৳${DEMO_LEADERS[place.rank - 1]?.amount}` : "অপেক্ষমাণ"}</span>
            </div>
          </div>
        ))}
      </div>
      {demo ? <ul className="mt-3 overflow-hidden rounded-xl bg-home-surface">
        {DEMO_LEADERS.map((row, index) => <li key={row.uid} className="grid grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-2 border-b border-home-surface-2/60 px-3 py-3 last:border-0">
          <span className="text-center text-[15px] font-bold">{["🥇", "🥈", "🥉"][index] ?? index + 1}</span>
          <div className="min-w-0"><span className="text-[15px] font-bold">UID***{row.uid}</span> <span className="text-[12px] text-home-muted">{row.game}</span></div>
          <span className="text-[15px] font-extrabold text-home-gold">৳{row.amount}</span>
        </li>)}
      </ul> : <p className="mt-3 rounded-xl border border-home-gold/25 bg-home-surface p-3 text-center text-xs text-home-muted">প্রকাশের জন্য অনুমোদিত বিজয়ীদের তালিকা এখনও যুক্ত হয়নি।</p>}
    </section>
  );
}

export function RecentWinners({ demo = false }: { demo?: boolean }) {
  const [playing, setPlaying] = useState(false);
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => { setReduced(media.matches); setPlaying(!media.matches); };
    update(); media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return (
    <section className="mt-5" aria-label="Recent winners">
      <h2 className="flex items-center gap-2 text-[16px] font-bold">
        <img src={winner.url} alt="" width={28} height={28} loading="lazy" className="h-7 w-7 object-contain" />
        সাম্প্রতিক বিজয়ীরা
      </h2>
      {demo ? <>
        <div className="mt-1 flex items-center justify-between"><DemoNotice /><button type="button" aria-label={playing ? "Pause recent winners" : "Resume recent winners"} onClick={() => setPlaying((value) => !value)} className="rounded-lg px-2 py-1 text-xs text-home-gold">{playing ? "থামান" : "চালান"}</button></div>
        <div className="promotion-winner-mask mt-3 h-[360px] overflow-hidden" data-testid="recent-winners-scroll">
          <div className="promotion-winner-track animate-winner-marquee" data-testid="recent-winners-track" style={{ animationPlayState: playing && !reduced ? "running" : "paused" }}>
            {[0, 1].map((copy) => <ul key={copy} aria-hidden={copy === 1} className="space-y-2 pb-2">
              {DEMO_RECENT.map((row, index) => <li key={row.uid} className="grid grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-2 rounded-xl bg-home-surface px-3 py-3">
                <img src={AVATARS[index % AVATARS.length] ?? avatar1.url} alt="" width={64} height={64} loading="lazy" className="h-8 w-8 rounded-full object-cover" />
                <div className="min-w-0"><span className="text-[15px] font-bold">UID***{row.uid}</span> <span className="text-[12px] text-home-muted">{row.game}</span></div>
                <span className="text-right text-[15px] font-extrabold text-home-gold">+৳{row.amount}</span>
              </li>)}
            </ul>)}
          </div>
        </div>
      </> : <div className="mt-3 flex items-center gap-3 rounded-xl border border-home-gold/25 bg-home-surface px-3 py-3">
        <img src={winner.url} alt="বিজয়ীর পুরস্কার" width={48} height={48} loading="lazy" className="h-12 w-12 shrink-0 object-contain" />
        <p className="min-w-0 text-xs text-home-muted">অনুমোদিত সাম্প্রতিক বিজয়ীদের তথ্য এখানে দেখানো হবে।</p>
      </div>}
    </section>
  );
}
