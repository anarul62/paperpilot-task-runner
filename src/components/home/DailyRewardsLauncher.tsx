import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, ChevronsDown, ChevronsUp, X } from "lucide-react";
import { DAILY_REWARD_TABS, type DailyGame } from "./daily-reward-art";
import { HomeSpecials } from "./HomeSpecials";
import type { EventBanner } from "@/lib/home-specials";
import featuredIcon from "@/assets/v81-rewards-featured.webp.asset.json";
import eventIcon from "@/assets/v81-rewards-event.webp.asset.json";
import trophy from "@/assets/v81-rw-trophy.gif.asset.json";

type FeaturedGame = { id?: string; name: string; img: string; cat: string; gameId?: string };
const SHORTCUTS = [
  { key: "featured", label: "Featured games", icon: featuredIcon.url },
  { key: "events", label: "Events", icon: eventIcon.url },
  ...DAILY_REWARD_TABS.map((item) => ({ key: item.id, label: item.label, icon: item.icon })),
];

/** Original floating artwork with automatic slides and manual controls. */
export function DailyRewardsLauncher<T extends FeaturedGame>({ featured, events, onOpen, onPlay, onEvent }: { featured: T[]; events: EventBanner[]; onOpen: (game: DailyGame) => void; onPlay: (game: T) => void; onEvent?: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [slide, setSlide] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPlaying(!motion.matches);
    const changed = () => setPlaying(!motion.matches);
    motion.addEventListener("change", changed);
    return () => motion.removeEventListener("change", changed);
  }, []);
  useEffect(() => {
    if (!playing || expanded || hidden) return;
    const timer = window.setInterval(() => setSlide((value) => (value + 1) % SHORTCUTS.length), 1800);
    return () => window.clearInterval(timer);
  }, [playing, expanded, hidden]);
  const [panel, setPanel] = useState<"featured" | "events" | null>(null);
  const current = SHORTCUTS[slide % SHORTCUTS.length];
  const items = expanded ? SHORTCUTS : current ? [current] : [];
  const press = (key: string) => {
    setPlaying(false);
    if (key === "events") onEvent?.();
    if (key === "featured" || key === "events") setPanel(key);
    else if (key === "egg" || key === "wheel" || key === "envelope") onOpen(key);
  };
  if (hidden) return null;
  return <>
    <aside aria-label="Reward shortcuts" className={`fixed bottom-[168px] right-1 z-40 flex flex-col items-center gap-1 rounded-2xl px-1 py-1.5 ${expanded ? "border border-foreground/15 bg-foreground/10 shadow-lg backdrop-blur-md" : ""}`}>
      <div className="flex items-center gap-1">
        <button type="button" aria-label={expanded ? "Collapse rewards" : "Show all rewards"} onClick={() => setExpanded((value) => !value)} className="grid h-7 w-7 place-items-center rounded-full bg-home-gold text-home-bg">{expanded ? <ChevronsDown className="h-4 w-4" /> : <ChevronsUp className="h-4 w-4" />}</button>
        <button type="button" aria-label="Hide rewards" onClick={() => { setHidden(true); setPanel(null); }} className="grid h-7 w-7 place-items-center rounded-full bg-foreground/25 text-foreground"><X className="h-4 w-4" /></button>
      </div>
      <div className="overflow-hidden">{items.map((item) => <button key={`${item.key}-${expanded ? "expanded" : slide}`} type="button" aria-label={item.label} onClick={() => press(item.key)} className={`h-12 w-12 p-0 active:scale-90 ${expanded ? "block" : "reward-shortcut-slide"}`}><img src={item.icon} alt="" width={48} height={48} loading="lazy" className="h-full w-full object-contain drop-shadow-lg" /></button>)}</div>
      {!expanded ? <div className="flex gap-2"><button type="button" aria-label="Previous shortcut" onClick={() => { setPlaying(false); setSlide((value) => (value + SHORTCUTS.length - 1) % SHORTCUTS.length); }} className="grid h-7 w-7 place-items-center rounded-full bg-home-surface text-home-gold"><ChevronLeft className="h-4 w-4" /></button><button type="button" aria-label="Next shortcut" onClick={() => { setPlaying(false); setSlide((value) => (value + 1) % SHORTCUTS.length); }} className="grid h-7 w-7 place-items-center rounded-full bg-home-surface text-home-gold"><ChevronRight className="h-4 w-4" /></button></div> : null}
      {expanded ? <Link to="/promotion" aria-label="Promotion" className="block h-12 w-12"><img src={trophy.url} alt="" width={48} height={48} loading="lazy" className="h-full w-full object-contain" /></Link> : null}
    </aside>
    <Dialog.Root open={panel !== null} onOpenChange={(open) => { if (!open) setPanel(null); }}>
      <Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-[80] bg-background/45 backdrop-blur-md" /><Dialog.Content className="reward-light-glass featured-popup-glass fixed left-1/2 top-1/2 z-[85] w-[calc(100%_-_2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-3xl p-4 text-foreground outline-none">
        <Dialog.Close aria-label="Close shortcuts" className="popup-close-control"><X className="h-5 w-5" /></Dialog.Close>
        <div className="max-h-[75dvh] overflow-y-auto">
        <Dialog.Title className="mb-4 text-center featured-title font-display text-lg italic tracking-wide text-foreground">{panel === "featured" ? "FEATURED" : "Events"}</Dialog.Title>
        <Dialog.Description className="sr-only">Games and events from the site owner’s catalog.</Dialog.Description>
        {panel === "featured" ? <div className="featured-light-grid grid grid-cols-3 gap-3">{featured.slice(0, 9).map((game) => <button key={game.id ?? game.name} type="button" aria-label={game.name} onClick={() => { setPanel(null); onPlay(game); }} className="featured-game-tile relative aspect-square overflow-hidden rounded-xl shadow-lg transition active:scale-95"><span className="featured-play-label" aria-hidden="true">Play</span><img src={game.img} alt={game.name} width={104} height={104} loading="lazy" className="h-full w-full object-cover" /></button>)}{!featured.length ? <p className="col-span-3 py-10 text-center text-sm text-home-muted">No games yet</p> : null}</div> : null}
        {panel === "events" ? events.length ? <HomeSpecials matches={[]} events={events} games={featured} onPlay={(game) => { setPanel(null); onPlay(game); }} /> : <Link to="/promotion" className="block rounded-xl bg-home-bg py-10 text-center text-sm font-bold">Promotion ›</Link> : null}
        </div>
      </Dialog.Content></Dialog.Portal>
    </Dialog.Root>
  </>;
}
