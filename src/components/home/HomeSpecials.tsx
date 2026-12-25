import { useNavigate } from "@tanstack/react-router";
import { toast } from "@/lib/i18n/toast";
import { findTarget, flagUrl, type EventBanner, type LiveMatch } from "@/lib/home-specials";
import { useLanguage } from "@/lib/i18n/context";

type SpecialGame = { id?: string; name: string; img: string; cat: string; gameId?: string };

function Team({ name }: { name: string }) {
  const flag = flagUrl(name);
  return <div className="flex w-20 shrink-0 flex-col items-center gap-1">
    {flag ? <img src={flag} alt={`${name} flag`} width={48} height={36} loading="lazy" className="h-9 w-12 rounded-sm object-cover shadow-md" /> : <span className="grid h-9 w-12 place-items-center rounded-sm bg-home-surface-2 font-display text-sm text-home-gold">{name.slice(0, 3).toUpperCase()}</span>}
    <span className="w-full truncate text-center text-[11px] font-bold text-foreground">{name}</span>
  </div>;
}

/** Only owner-supplied match and event records appear; no fabricated scores or automatic advancement. */
export function HomeSpecials<T extends SpecialGame>({ matches, events, games, onPlay }: { matches: LiveMatch[]; events: EventBanner[]; games: T[]; onPlay: (game: T) => void }) {
  const { t } = useLanguage();
  const navigate = useNavigate();
  if (!matches.length && !events.length) return null;
  const openEvent = (href: string) => {
    if (/^https?:\/\//i.test(href)) { window.open(href, "_blank", "noopener,noreferrer"); return; }
    const path = href.replace(/^\/m(?=\/)/, "");
    if (!path.startsWith("/") || path.startsWith("//")) return;
    navigate({ to: path }).catch(() => toast.error(t("পৃষ্ঠাটি খোলা যায়নি")));
  };
  return <section aria-label="Matches and events" className="mt-3 flex snap-x snap-mandatory gap-2 overflow-x-auto [scrollbar-width:none]">
    {matches.map((match) => {
      const target = findTarget(games, match.target);
      return <article key={`match-${match.id}`} className="live-match-card w-full shrink-0 snap-center rounded-2xl border border-home-gold/40 p-3">
        <div className="flex items-center justify-between text-[10px] font-bold"><span className="truncate text-home-muted">🏏 {match.league || "Cricket"}</span>{match.live ? <span className="rounded-full bg-home-hot px-2 py-0.5 text-foreground">LIVE</span> : null}</div>
        <div className="mt-2 flex items-center justify-between"><Team name={match.team1} /><div className="min-w-0 flex-1 px-1 text-center"><p className="font-display text-lg text-home-gold">{match.score || "VS"}</p>{match.info ? <p className="truncate text-[10px] text-home-muted">{match.info}</p> : null}</div><Team name={match.team2} /></div>
        <button type="button" disabled={!target} onClick={() => { if (target) onPlay(target); }} className="neon-gold-btn mx-auto mt-2 block rounded-full px-6 py-1.5 text-xs font-bold disabled:opacity-50">{target ? t("খেলুন") : t("গেম উপলব্ধ নয়")} ›</button>
      </article>;
    })}
    {events.map((event) => <article key={`event-${event.id}`} className="w-full shrink-0 snap-center">
      <button type="button" aria-label={event.name} onClick={() => openEvent(event.href)} className="block aspect-[2/1] w-full overflow-hidden rounded-2xl border border-home-gold/40"><img src={event.img} alt={event.name} width={640} height={320} loading="lazy" className="h-full w-full object-cover" /></button>
      {event.info ? <p className="mt-1 text-xs text-home-muted">{event.info}</p> : null}
    </article>)}
  </section>;
}
