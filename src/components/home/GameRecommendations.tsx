import { Flame } from "lucide-react";
import { useLanguage } from "@/lib/i18n/context";

type RecommendationGame = {
  id?: string;
  name: string;
  img: string;
  cat: string;
  hot: boolean;
  vendor?: string;
};

export function GameRecommendations<T extends RecommendationGame>({
  games,
  categories,
  onCategory,
  onPlay,
}: {
  games: T[];
  categories: { key: string; label: string }[];
  onCategory: (key: string) => void;
  onPlay: (game: T) => void;
}) {
  const { t } = useLanguage();
  return categories.filter((category) => category.key !== "hot").map((category) => {
    const items = games.filter((game) => game.cat === category.key);
    if (!items.length) return null;
    return (
      <section key={category.key} aria-label={`${category.label} recommendations`} className="mt-4">
        <h2 className="flex items-center gap-2 border-l-4 border-home-gold pl-2 font-display text-sm tracking-wider text-home-gold">
          {category.label}
          <button type="button" onClick={() => onCategory(category.key)} className="ml-auto text-[11px] font-bold text-home-muted">
            {t("সব দেখুন")} ({items.length}) ›
          </button>
        </h2>
        <div className="mt-2 grid auto-cols-[104px] grid-flow-col grid-rows-2 gap-2 overflow-x-auto scroll-smooth pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {items.slice(0, 20).map((game) => (
            <button key={game.id ?? game.name} type="button" aria-label={game.name} onClick={() => onPlay(game)} className="game-card-gold relative h-[104px] w-[104px] overflow-hidden rounded-xl">
              <img src={game.img} alt={`${game.name} game tile`} width={104} height={104} loading="lazy" className="h-full w-full object-cover" />
              {game.vendor && game.vendor !== "manual" ? <span className="absolute left-1 top-1 rounded bg-home-bg/80 px-1 text-[9px] font-bold uppercase text-home-gold">{game.vendor}</span> : null}
              {game.hot ? <span className="absolute bottom-5 left-1 flex items-center gap-0.5 rounded-full bg-home-hot px-1.5 text-[9px] font-bold text-foreground"><Flame className="h-2.5 w-2.5" /> HOT</span> : null}
              <span className="absolute inset-x-0 bottom-0 truncate bg-home-bg/75 px-1 py-0.5 text-[10px] font-bold text-foreground">{game.name}</span>
            </button>
          ))}
        </div>
      </section>
    );
  });
}