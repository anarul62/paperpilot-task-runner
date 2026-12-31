import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { getRecentWinners } from "@/lib/recent-winners.functions";
import { WINNERS_QUERY_KEY, type WinnerRow } from "@/lib/recent-winners";
import { listSiteGames } from "@/lib/site.functions";
import { gameSlug } from "@/lib/game-slug";
import { useLanguage } from "@/lib/i18n/context";
import crown1 from "@/assets/v81-restored-public-promo-icons-crown1.webp.asset.json";
import crown2 from "@/assets/v81-restored-public-promo-icons-crown2.webp.asset.json";
import crown3 from "@/assets/v81-restored-public-promo-icons-crown3.webp.asset.json";
import avatar from "@/assets/promotion-character-1.png.asset.json";
import winner from "@/assets/v81-restored-public-promo-icons-winner.gif.asset.json";

function WinnerImage({ row, large = false }: { row: WinnerRow; large?: boolean }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [row.image]);
  return <img src={failed || !row.image ? avatar.url : row.image} onError={() => setFailed(true)} alt="" width={large ? 72 : 44} height={large ? 72 : 44} loading="lazy" referrerPolicy="no-referrer" className={large ? "recent-winner-avatar" : "h-11 w-11 shrink-0 rounded-full object-cover"} />;
}
function WinnerPodium({ leaders, currency }: { leaders: WinnerRow[]; currency: string }) {
  return <div className="recent-winner-podium" data-testid="recent-winners-podium">{[1, 0, 2].map((index) => {
    const row = leaders[index];
    if (!row) return <div key={index} />;
    return <div key={row.id} className={`recent-winner-place recent-winner-place-${index + 1}`}>
      <div className="recent-winner-portrait"><img src={[crown1.url, crown2.url, crown3.url][index]} alt="" width={40} height={28} loading="lazy" className="recent-winner-crown" /><WinnerImage row={row} large /><span className="recent-winner-rank">NO{index + 1}</span></div>
      <p className="w-full truncate text-center text-xs font-bold sm:text-sm" title={row.game}>{row.game}</p><p className="text-[10px] text-home-muted sm:text-xs">{row.nickname}</p><strong className="recent-winner-prize">{currency}{row.amount.toLocaleString("en-US", { maximumFractionDigits: 2 })}</strong>
    </div>;
  })}</div>;
}

/** One saved feed is shared by home and promotion; no generated winner fallback. */
export function RecentWinners() {
  const load = useServerFn(getRecentWinners);
  const gamesLoad = useServerFn(listSiteGames);
  const { currency, t } = useLanguage();
  const query = useQuery({ queryKey: WINNERS_QUERY_KEY, queryFn: () => load(), staleTime: 15000, refetchInterval: 60000 });
  const games = useQuery({ queryKey: ["recent-winner-games"], queryFn: () => gamesLoad(), staleTime: 60000 });
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setPlaying(!media.matches);
    update(); media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const rows = query.data?.rows ?? [];
  const scrolling = rows.length > 4;
  return <section className="mt-5" aria-label="Recent winners">
    <div className="flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-base font-bold"><img src={winner.url} alt="" width={28} height={28} loading="lazy" className="h-7 w-7 object-contain" />সাম্প্রতিক বিজয়ীরা</h2>
      {scrolling ? <button type="button" aria-label={playing ? "Pause recent winners" : "Resume recent winners"} onClick={() => setPlaying((value) => !value)} className="rounded-full border border-home-gold/30 px-3 py-1 text-xs text-home-gold">{playing ? "থামান" : "চালান"}</button> : null}</div>
    {query.isPending ? <p className="mt-3 text-sm text-home-muted">বিজয়ীদের তালিকা লোড হচ্ছে…</p> : query.isError ? <p role="alert" className="mt-3 text-sm text-home-muted">বিজয়ীদের তালিকা লোড করা যায়নি।</p> : rows.length ? <>
      <WinnerPodium leaders={query.data?.leaders ?? []} currency={currency} />
      <p className="mb-2 text-[10px] text-home-muted">অ্যাডমিন আপলোড করা তালিকা · ওয়ালেটের লেনদেন নয়</p>
      <div className={`recent-winner-window ${scrolling ? "promotion-winner-mask" : ""}`} data-testid="recent-winners-scroll" onPointerDown={() => setPlaying(false)}>
        <div className={scrolling ? "promotion-winner-track animate-winner-marquee" : ""} data-testid="recent-winners-track" style={{ animationDuration: `${Math.max(26, rows.length * 3)}s`, animationPlayState: playing ? "running" : "paused" }}>
          {(scrolling ? [0, 1] : [0]).map((copy) => <ul key={copy} data-copy={copy} aria-hidden={copy === 1} inert={copy === 1} className="pb-2">{rows.map((row) => {
            const game = games.data?.find((item) => item.name.toLowerCase() === row.game.toLowerCase() && !item.locked);
            return <li key={row.id} className="recent-winner-row"><WinnerImage row={row} /><div className="min-w-0"><p className="truncate text-xs font-bold sm:text-sm" title={row.game}>{row.game}</p><p className="mt-1 text-xs text-home-muted">{row.nickname}</p></div><strong className="recent-winner-amount">{currency}{row.amount.toLocaleString("en-US", { maximumFractionDigits: 2 })}</strong>
              {game ? <Link to="/game/$slug" params={{ slug: gameSlug(game.name, game.id) }} tabIndex={copy === 1 ? -1 : 0} className="recent-winner-play" aria-label={`${t("এখন খেলা")} ${row.game}`}>এখন খেলা</Link> : <Link to="/home" tabIndex={copy === 1 ? -1 : 0} className="recent-winner-play" aria-label={`${t("গেম দেখুন")} ${row.game}`}>গেম দেখুন</Link>}
            </li>;
          })}</ul>)}
        </div>
      </div>
    </> : <p className="mt-3 rounded-xl border border-home-gold/25 bg-home-surface p-3 text-center text-xs text-home-muted">অনুমোদিত সাম্প্রতিক বিজয়ীদের তথ্য এখানে দেখানো হবে।</p>}
  </section>;
}
