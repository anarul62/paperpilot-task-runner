import crown1 from "@/assets/v81-restored-public-promo-icons-crown1.webp.asset.json";
import crown2 from "@/assets/v81-restored-public-promo-icons-crown2.webp.asset.json";
import crown3 from "@/assets/v81-restored-public-promo-icons-crown3.webp.asset.json";
import place1 from "@/assets/v81-restored-public-promo-icons-place1.webp.asset.json";
import place2 from "@/assets/v81-restored-public-promo-icons-place2.webp.asset.json";
import place3 from "@/assets/v81-restored-public-promo-icons-place3.webp.asset.json";
import stage from "@/assets/v81-restored-public-promo-icons-rank-stage.webp.asset.json";
import trophy from "@/assets/v81-restored-public-promo-icons-trophy.png.asset.json";
import winner from "@/assets/v81-restored-public-promo-icons-winner.gif.asset.json";

const PLACES = [
  { rank: 2, crown: crown2.url, badge: place2.url, left: "1%", width: "29%", top: "44%" },
  { rank: 1, crown: crown1.url, badge: place1.url, left: "30.5%", width: "39%", top: "21%" },
  { rank: 3, crown: crown3.url, badge: place3.url, left: "70%", width: "29%", top: "44%" },
];

/** Archive artwork is always visible, without inventing player identities or prizes. */
export function WinnerLeaderboard() {
  return (
    <section className="mt-5" aria-label="Winner leaderboard">
      <h2 className="flex items-center gap-2 text-[16px] font-bold">
        <img src={trophy.url} alt="" width={24} height={24} loading="lazy" className="h-6 w-6 object-contain" />
        টপ উইনার লিডারবোর্ড
      </h2>
      <div className="relative mt-16 aspect-[1920/683] w-full" data-testid="winner-podium">
        <img src={stage.url} alt="উইনার পুরস্কারের মঞ্চ" width={1920} height={683} loading="lazy" className="pointer-events-none absolute inset-0 h-full w-full object-contain" />
        {PLACES.map((place) => (
          <div key={place.rank} className="absolute flex flex-col items-center" style={{ left: place.left, width: place.width, top: place.top, bottom: "16%" }}>
            <div className="absolute flex flex-col items-center" style={{ bottom: place.rank === 1 ? "calc(100% - 12px)" : "calc(100% - 6px)" }}>
              <div className="relative">
                <img src={place.crown} alt="" width={48} height={32} loading="lazy" className="absolute -top-5 left-1/2 h-6 w-10 -translate-x-1/2 -rotate-12 object-contain" />
                <div className={`grid place-items-center rounded-full border-2 border-home-gold bg-home-surface ${place.rank === 1 ? "h-14 w-14" : "h-12 w-12"}`}>
                  <img src={trophy.url} alt="" width={24} height={24} loading="lazy" className="h-6 w-6 object-contain" />
                </div>
              </div>
              <img src={place.badge} alt={`NO${place.rank}`} width={48} height={20} loading="lazy" className="-mt-2 h-4 w-12 object-contain" />
            </div>
            <span className="mt-auto text-[10px] font-semibold text-home-gold">অপেক্ষমাণ</span>
          </div>
        ))}
      </div>
      <p className="mt-3 rounded-xl border border-home-gold/25 bg-home-surface p-3 text-center text-xs text-home-muted">প্রকাশের জন্য অনুমোদিত বিজয়ীদের তালিকা এখনও যুক্ত হয়নি।</p>
    </section>
  );
}

export function RecentWinners() {
  return (
    <section className="mt-5" aria-label="Recent winners">
      <h2 className="flex items-center gap-2 text-[16px] font-bold">
        <img src={winner.url} alt="" width={28} height={28} loading="lazy" className="h-7 w-7 object-contain" />
        সাম্প্রতিক বিজয়ীরা
      </h2>
      <div className="mt-3 flex items-center gap-3 rounded-xl border border-home-gold/25 bg-home-surface px-3 py-3">
        <img src={winner.url} alt="বিজয়ীর পুরস্কার" width={48} height={48} loading="lazy" className="h-12 w-12 shrink-0 object-contain" />
        <p className="min-w-0 text-xs text-home-muted">অনুমোদিত সাম্প্রতিক বিজয়ীদের তথ্য এখানে দেখানো হবে।</p>
      </div>
    </section>
  );
}
