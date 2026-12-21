import crown1 from "@/assets/v81-restored-public-promo-icons-crown1.webp.asset.json";
import crown2 from "@/assets/v81-restored-public-promo-icons-crown2.webp.asset.json";
import crown3 from "@/assets/v81-restored-public-promo-icons-crown3.webp.asset.json";
import place1 from "@/assets/v81-restored-public-promo-icons-place1.webp.asset.json";
import place2 from "@/assets/v81-restored-public-promo-icons-place2.webp.asset.json";
import place3 from "@/assets/v81-restored-public-promo-icons-place3.webp.asset.json";
import media__promo_icons_rank_stage_webp from "@/assets/v81-restored-public-promo-icons-rank-stage.webp.asset.json";
import { useEffect, useMemo, useRef, useState } from "react";

export type WinnerGame = {
  id?: string | undefined;
  name: string;
  img: string;
};

type WinnerRow = {
  key: string;
  game: WinnerGame;
  player: string;
  amount: number;
};

const chars = "abcdefghijklmnopqrstuvwxyz0123456789";

function maskedPlayer() {
  const stars = "*".repeat(4 + Math.floor(Math.random() * 5));
  let tail = "";
  for (let i = 0; i < 3; i += 1) tail += chars[Math.floor(Math.random() * chars.length)];
  return `${stars}${tail}`;
}

function amountFor(rank: number) {
  const base = 320_000 - rank * 9_500;
  const jitter = Math.floor(Math.random() * 60) * 120;
  return Math.max(4_800, base - jitter);
}

function makeRow(games: WinnerGame[], rank: number): WinnerRow | null {
  if (games.length === 0) return null;
  const game = games[Math.floor(Math.random() * games.length)]!;
  return {
    key: `${game.name}-${Math.random().toString(36).slice(2, 9)}`,
    game,
    player: maskedPlayer(),
    amount: amountFor(rank),
  };
}

function pick(games: WinnerGame[], count: number): WinnerRow[] {
  const rows: WinnerRow[] = [];
  for (let i = 0; i < count; i += 1) {
    const row = makeRow(games, i);
    if (row) rows.push(row);
  }
  return rows;
}

const money = (n: number) =>
  `৳${n.toLocaleString("en-US", { maximumFractionDigits: 1 })}`;

export function WinnersBoard({
  games,
  onPlay,
}: {
  games: WinnerGame[];
  onPlay: (game: WinnerGame) => void;
}) {
  const [top, setTop] = useState<WinnerRow[]>([]);
  const [list, setList] = useState<WinnerRow[]>([]);
  const poolRef = useRef<WinnerGame[]>([]);

  const pool = useMemo(() => games.filter((g) => g.img), [games]);
  useEffect(() => { poolRef.current = pool; }, [pool]);
  const poolKey = pool.map((g) => g.name).join("|");

  // Build everything client-side only (keeps SSR markup stable).
  useEffect(() => {
    const p = poolRef.current;
    if (p.length === 0) return;
    setTop(pick(p, 3));
    setList(pick(p, 8).map((r, i) => ({ ...r, amount: amountFor(i + 3) })));
  }, [poolKey, pool.length]);

  // Top 3 winners stay put for 10–20 minutes before changing.
  useEffect(() => {
    if (pool.length === 0) return;
    let timer = 0;
    const schedule = () => {
      const ms = (10 + Math.random() * 10) * 60_000;
      timer = window.setTimeout(() => {
        setTop(pick(poolRef.current, 3));
        schedule();
      }, ms);
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, [poolKey, pool.length]);

  // Refresh the scrolling pool occasionally (never mid-scroll jumps).
  useEffect(() => {
    if (pool.length === 0) return;
    const id = window.setInterval(() => {
      setList(pick(poolRef.current, 8).map((r, i) => ({ ...r, amount: amountFor(i + 3) })));
    }, 60_000);
    return () => window.clearInterval(id);
  }, [poolKey, pool.length]);


  if (top.length === 0) return null;

  const slots = parseMigrationValue0([
    { row: top[1], n: 2, left: "1%", width: "29%", top: "44%", av: "-62%", size: "h-12 w-12", badge: "bg-[oklch(0.75_0.08_250)]", crown: "grayscale" },
    { row: top[0], n: 1, left: "30.5%", width: "39%", top: "21%", av: "-58%", size: "h-14 w-14", badge: "bg-[oklch(0.82_0.16_85)]", crown: "" },
    { row: top[2], n: 3, left: "70%", width: "29%", top: "44%", av: "-62%", size: "h-12 w-12", badge: "bg-[oklch(0.72_0.13_55)]", crown: "hue-rotate-[-25deg]" },
  ].filter((s) => s.row));

  return (
    <section className="mt-5">
      <div className="relative mt-16 w-full" style={{ aspectRatio: "1920 / 683" }}>
        <img
          src={media__promo_icons_rank_stage_webp.url}
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full object-contain"
        />
        {slots.map((s) => (
          <button
            key={s.row.key}
            type="button"
            onClick={() => onPlay(s.row.game)}
            className="absolute flex flex-col items-center active:scale-95"
            style={{ left: s.left, width: s.width, top: s.top, bottom: "16%" }}
          >
            <span className="absolute flex flex-col items-center" style={{ bottom: s.n === 1 ? "calc(100% - 12px)" : "calc(100% - 6px)" }}>
              <span className="relative">
                <img src={rankCrowns[s.n]} alt="" className="absolute -top-4 left-1/2 h-6 w-auto -translate-x-1/2 -rotate-12 object-contain" />
                <img
                  src={s.row.game.img}
                  alt={`${s.row.game.name} winner`}
                  width={112}
                  height={112}
                  className={`${s.size} rounded-full border-2 border-home-gold object-cover`}
                />
              </span>
              <img src={rankPlaces[s.n]} alt={`NO${s.n}`} className="-mt-2 h-4 w-auto object-contain" />
            </span>
            <span className="mt-auto flex w-full flex-col items-center gap-0.5 px-1 pb-0.5">
              <span className="w-full truncate text-[11px] font-bold text-foreground">{s.row.game.name}</span>
              {s.n === 1 && <span className="w-full truncate text-[10px] text-foreground/80">{s.row.player}</span>}
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-extrabold text-home-gold">
                {money(s.row.amount)}
              </span>
            </span>
          </button>
        ))}
      </div>

      <div
        className="mt-3 h-[248px] overflow-hidden rounded-2xl border border-home-blue/50 bg-home-surface px-3"
        style={{
          maskImage: "linear-gradient(to bottom, transparent, #000 14%, #000 88%, transparent)",
          WebkitMaskImage:
            "linear-gradient(to bottom, transparent, #000 14%, #000 88%, transparent)",
        }}
      >
        <ul className="animate-winner-marquee">
          {[...list, ...list].map((row, i) => (
            <li
              key={`${row.key}-${i}`}
              className="flex items-center gap-2.5 border-b border-home-blue/15 py-2.5"
            >
              <img
                src={row.game.img}
                alt={`${row.game.name} tile`}
                loading="lazy"
                width={96}
                height={96}
                className="h-10 w-10 shrink-0 rounded-full object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-semibold text-foreground">
                  {row.game.name}
                </p>
                <p className="truncate text-[11px] text-home-muted">{row.player}</p>
              </div>
              <span className="shrink-0 text-[13px] font-extrabold text-home-blue">
                {money(row.amount)}
              </span>
              <button
                type="button"
                onClick={() => onPlay(row.game)}
                className="shrink-0 rounded-full bg-gradient-to-b from-[#67e8f9] via-[#3b82f6] to-[#1d4ed8] px-3 py-1.5 text-[11px] font-bold text-white active:scale-95"
              >
                Play now
              </button>
            </li>
          ))}
        </ul>
      </div>

    </section>
  );
}

function parseMigrationValue0(input: unknown): Array<{ row: WinnerRow; n: number; left: string; width: string; top: string; av: string; size: string; badge: string; crown: string }> {
  
  if (!migrationScoped10(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }

function migrationScoped10(value: unknown): value is Array<{ row: WinnerRow; n: number; left: string; width: string; top: string; av: string; size: string; badge: string; crown: string }> { return (Array.isArray(value) && value.every((item0: unknown) => (migrationRecord(item0) && (migrationRecord(item0["row"]) && typeof item0["row"]["key"] === "string" && (migrationRecord(item0["row"]["game"]) && (item0["row"]["game"]["id"] === undefined || (item0["row"]["game"]["id"] === undefined || typeof item0["row"]["game"]["id"] === "string")) && typeof item0["row"]["game"]["name"] === "string" && typeof item0["row"]["game"]["img"] === "string") && typeof item0["row"]["player"] === "string" && (typeof item0["row"]["amount"] === "number" && Number.isFinite(item0["row"]["amount"]))) && (typeof item0["n"] === "number" && Number.isFinite(item0["n"])) && typeof item0["left"] === "string" && typeof item0["width"] === "string" && typeof item0["top"] === "string" && typeof item0["av"] === "string" && typeof item0["size"] === "string" && typeof item0["badge"] === "string" && typeof item0["crown"] === "string"))); }

const rankCrowns: Record<number, string> = { 1: crown1.url, 2: crown2.url, 3: crown3.url };
const rankPlaces: Record<number, string> = { 1: place1.url, 2: place2.url, 3: place3.url };
