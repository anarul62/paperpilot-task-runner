import prizeDisplay from "@/assets/v8-prize-display.avif.asset.json";
import { WinnerLeaderboard, RecentWinners } from "./WinnersBoard";
import recordHeading from "@/assets/v8-record-heading.avif.asset.json";

export function PrizeArtwork() {
  return (
    <section aria-label="Jackpot" className="mt-3">
      <div className="relative w-full">
        <img src={prizeDisplay.url} alt="Jackpot" width={1140} height={270} loading="lazy" className="h-auto w-full" />
        <p className="absolute left-[16%] right-[18%] top-[59%] -translate-y-1/2 text-center text-xs font-bold text-home-gold">যাচাইকৃত তথ্য অপেক্ষমাণ</p>
      </div>
      <WinnerLeaderboard />
      <RecentWinners />
      <section aria-label="Verified prize records" className="mt-6 rounded-xl border border-home-gold/25 bg-home-surface px-3 pb-3">
        <h2 className="mx-auto mt-6 aspect-[710/52] w-full max-w-[420px] overflow-hidden">
          <img src={recordHeading.url} alt="গ্র্যান্ড প্রাইজ রেকর্ড" width={710} height={281} loading="lazy" className="h-auto w-full" />
        </h2>
        <p className="mt-2 text-center text-xs text-home-muted">প্রকাশের জন্য অনুমোদিত পুরস্কারের রেকর্ড এখনও যুক্ত হয়নি।</p>
      </section>
    </section>
  );
}