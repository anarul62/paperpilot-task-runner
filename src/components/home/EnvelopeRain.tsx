import { useEffect, useState } from "react";
import card from "@/assets/source-card-red.png.asset.json";

type RainCard = { id: number; lane: number };

export function EnvelopeRain({ onPick, busy, animated }: { onPick: () => void; busy: boolean; animated: boolean }) {
  const [cards, setCards] = useState<RainCard[]>([]);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    let nextId = 0;
    const spawn = () => {
      const batch = Array.from({ length: 4 }, (_, lane) => ({ id: nextId++, lane }));
      setCards((current) => [...current.slice(-32), ...batch]);
    };
    spawn();
    if (!animated || paused || busy) return;
    const timer = window.setInterval(spawn, 1100);
    return () => window.clearInterval(timer);
  }, [animated, paused, busy]);
  return <div data-testid="envelope-rain" className="relative mx-auto mt-3 h-[min(60dvh,650px)] w-full overflow-hidden">
    {cards.map((item) => <button key={item.id} type="button" aria-label="কার্ড খুলুন" disabled={busy} onClick={onPick} className="source-rain-card absolute top-0 disabled:cursor-not-allowed" style={{ left: `${25 * item.lane + 12.5}%`, marginLeft: "-28px", animationDelay: `${item.lane * 0.12}s`, animationPlayState: paused || busy ? "paused" : "running", ...(!animated ? { animation: "none", top: "30%" } : {}) }}><img src={card.url} alt="" width={56} height={78} className="h-[78px] w-14 object-contain" /></button>)}
    <button type="button" onClick={() => setPaused((current) => !current)} aria-label={paused ? "খামের বৃষ্টি চালু করুন" : "খামের বৃষ্টি থামান"} className="absolute inset-x-0 bottom-12 text-center text-sm font-bold text-home-gold">কার্ডে ক্লিক করে খুলুন</button>
    {busy ? <p role="status" className="absolute inset-x-0 bottom-3 text-center text-sm text-foreground">পুরস্কার যাচাই হচ্ছে…</p> : null}
  </div>;
}
