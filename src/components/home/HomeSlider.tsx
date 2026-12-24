import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

export type HomeBanner = { url: string; alt: string };

/**
 * Promo banner slider: auto-plays, supports swipe, shows a progress bar and
 * emerald/gold pill indicators.
 */
export function HomeSlider({ banners }: { banners: HomeBanner[] }) {
  const [index, setIndex] = useState(0);
  const [animate, setAnimate] = useState(true);
  const [paused, setPaused] = useState(true);
  const startX = useRef<number | null>(null);
  const dragX = useRef(0);
  const [drag, setDrag] = useState(0);

  const count = banners.length;

  useEffect(() => {
    setPaused(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    if (paused || count < 2) return;
    const id = window.setInterval(() => {
      setAnimate(true);
      setIndex((i) => i + 1);
    }, 4000);
    return () => window.clearInterval(id);
  }, [paused, count]);

  // snap back from the cloned first slide without animating
  useEffect(() => {
    if (index !== count) return;
    const id = window.setTimeout(() => {
      setAnimate(false);
      setIndex(0);
    }, 520);
    return () => window.clearTimeout(id);
  }, [index, count]);

  const active = index % count;

  const endDrag = () => {
    const dx = dragX.current;
    startX.current = null;
    dragX.current = 0;
    setDrag(0);
    setPaused(true);
    if (Math.abs(dx) < 45) return;
    setAnimate(true);
    setIndex((i) => {
      if (dx < 0) return i + 1;
      return i === 0 ? count - 1 : i - 1;
    });
  };

  if (count === 0) return null;

  return (
    <section className="mt-3">
      <div
        className="relative overflow-hidden rounded-3xl border border-home-blue/40 bg-home-surface shadow-[0_10px_30px_-12px_var(--home-blue)]"
        onTouchStart={(e) => {
          startX.current = e.touches[0]?.clientX ?? null;
          setPaused(true);
        }}
        onTouchMove={(e) => {
          if (startX.current === null) return;
          dragX.current = (e.touches[0]?.clientX ?? 0) - startX.current;
          setDrag(dragX.current);
        }}
        onTouchEnd={endDrag}
      >
        <div
          className={`flex ${animate && drag === 0 ? "transition-transform duration-500 ease-out" : ""}`}
          style={{ transform: `translateX(calc(-${index * 100}% + ${drag}px))` }}
        >
          {[...banners, banners[0]!].map((b, i) => (
            <img
              key={`${b.url}-${i}`}
              src={b.url}
              alt={b.alt}
              data-downloadable
              width={1200}
              height={608}
              loading={i === 0 ? "eager" : "lazy"}
              fetchPriority={i === 0 ? "high" : "low"}
              className="h-auto w-full shrink-0 object-cover"
            />
          ))}
        </div>

        {/* gold frame glow + bottom fade */}
        <div className="pointer-events-none absolute inset-0 rounded-3xl ring-1 ring-inset ring-home-gold/25" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-home-bg/80 to-transparent" />

        {/* slide counter */}
        <span className="absolute right-2.5 top-2.5 rounded-full bg-home-bg/70 px-2 py-0.5 text-[10px] font-bold tracking-wider text-home-gold">
          {active + 1}/{count}
        </span>

        {/* autoplay progress */}
        <div className="absolute inset-x-0 bottom-0 h-[3px] bg-home-bg/50">
          <div
            key={active}
            className="h-full bg-gradient-to-r from-home-blue via-home-neon to-home-gold"
            style={{
              animation: paused ? "none" : "splash-bar 4s linear both",
              transformOrigin: "left",
            }}
          />
        </div>
      </div>

      <div className="mt-2.5 flex justify-center gap-1.5">
        {banners.map((_, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Banner ${i + 1}`}
            onClick={() => {
              setAnimate(true);
              setIndex(i);
              setPaused(true);
            }}
            className={`h-1.5 rounded-full transition-all ${
              i === active
                ? "w-6 bg-gradient-to-r from-home-blue to-home-gold shadow-[0_0_10px_var(--home-neon)]"
                : "w-1.5 bg-home-surface-2"
            }`}
          />
        ))}
        <button type="button" aria-label={paused ? "ব্যানার চালান" : "ব্যানার থামান"} onClick={() => setPaused((value) => !value)} className="ml-2 grid h-6 w-6 place-items-center rounded-full border border-home-gold/40 text-home-gold">
          {paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
        </button>
      </div>
    </section>
  );
}
