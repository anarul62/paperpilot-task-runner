import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { getMyBets } from "@/lib/my-bets.functions";
import { ChevronLeft, Search } from "lucide-react";
import { NoData } from "@/components/records/RecordShell";
import { Dropdown } from "@/components/records/Dropdown";
import type { DayRange } from "@/components/records/DateRangeChip";
import { DateRangeChip } from "@/components/records/DateRangeChip";
import { BottomNav } from "@/components/home/BottomNav";
import { SupportButton } from "@/components/SupportButton";
import type { BetRecord } from "@/lib/user-data";
import { formatTime, getBets, getCurrentAccount, inRange } from "@/lib/user-data";

export const Route = createFileRoute("/betting-record")({
  component: BettingRecordPage,
  head: () => ({
    meta: [
      { title: "Bet History — raxclub1.world" },
      {
        name: "description",
        content: "raxclub1.world Bet History — Slot, Live, Fish, Poker ও Sports অনুযায়ী বেটের হিসাব দেখুন।",
      },
      { property: "og:title", content: "Bet History — raxclub1.world" },
      { property: "og:description", content: "ক্যাটাগরি অনুযায়ী আপনার সব বেটের সময়, পরিমাণ ও ফলাফল।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const categories = ["Slot", "Live", "Fish", "Poker", "Sports"] as const;
type Category = (typeof categories)[number];
const statusOptions = ["All", "Settled", "Pending"] as const;
type Status = (typeof statusOptions)[number];

function categoryOf(b: BetRecord): Category {
  const s = `${b.game} ${b.provider}`.toLowerCase();
  if (/fish|fishing|shooting/.test(s)) return "Fish";
  if (/sport|cricket|football|soccer|exchange|sbo|saba/.test(s)) return "Sports";
  if (/poker|teen ?patti|rummy|andar|bahar|card/.test(s)) return "Poker";
  if (/live|evolution|baccarat|roulette|sexy|casino/.test(s)) return "Live";
  return "Slot";
}

const fmt = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function todayRange(): DayRange {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

function BettingRecordPage() {
  const navigate = useNavigate();
  const [cat, setCat] = useState<Category>("Slot");
  const [status, setStatus] = useState<Status>("All");
  const [range, setRange] = useState<DayRange | null>(null);
  const [query, setQuery] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [bets, setBets] = useState<BetRecord[]>(() => getBets());

  useEffect(() => {
    const acc = getCurrentAccount();
    if (!acc) return;
    const since = new Date(Date.now() - 60 * 86400000).toISOString();
    void getMyBets({ data: { phone: acc.phone, password: acc.password || "", since } })
      .then((list) => {
        if (!list.length) return;
        setBets(
          list.map((b) => ({
            id: b.id,
            game: b.game,
            provider: b.category,
            stake: b.stake,
            payout: b.payout,
            createdAt: b.createdAt,
            status: "settled" as const,
          })),
        );
      })
      .catch(() => {});
  }, []);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bets
      .filter((b) => {
        const okDate = range
          ? new Date(b.createdAt) >= range.start && new Date(b.createdAt) <= range.end
          : inRange(b.createdAt, "today");
        const okStatus =
          status === "All" || (status === "Pending" ? b.status === "pending" : b.status === "settled");
        const okQ = !q || b.game.toLowerCase().includes(q) || b.provider.toLowerCase().includes(q);
        return okDate && okStatus && okQ && categoryOf(b) === cat;
      })
      .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [bets, range, status, cat, query]);

  const betAmount = rows.reduce((s, b) => s + b.stake, 0);
  const valid = rows.filter((b) => b.status === "settled").reduce((s, b) => s + b.stake, 0);
  const winnings = rows.reduce((s, b) => s + b.payout, 0);
  const pl = winnings - betAmount;
  const r = range ?? todayRange();
  
  const label = `${p(r.start)} 00:00:00- ${p(r.end)} 23:59:59`;

  return (
    <div className="min-h-screen bg-dep-card pb-44 text-dep-text">
      <header className="flex items-center gap-2 bg-rec-head px-3 py-3">
        <button type="button" aria-label="ব্যাক" onClick={() => navigate({ to: "/account" })} className="text-rec-gold active:scale-90">
          <ChevronLeft className="h-6 w-6" strokeWidth={3} />
        </button>
        <h1 className="flex-1 text-center text-[17px] font-bold text-rec-gold">Bet History</h1>
        <span className="w-6" />
      </header>

      <div className="mx-auto w-full max-w-md">
        <div className="grid grid-cols-5 border-b border-dep-border">
          {categories.map((c) => {
            const on = c === cat;
            return (
              <button key={c} type="button" onClick={() => setCat(c)} className="relative py-3 text-[15px]">
                <span className={on ? "font-bold text-rec-blue" : "text-dep-text"}>{c}</span>
                {on ? <span className="absolute inset-x-0 bottom-0 h-[3px] bg-rec-blue" /> : null}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 px-2 py-2">
          <DateRangeChip range={range} fallbackLabel={label} onChange={setRange} />
          <Dropdown value={status} options={statusOptions} onChange={setStatus} />
          <button type="button" aria-label="Search" onClick={() => setShowSearch((v) => !v)} className="ml-auto p-1 text-rec-blue">
            <Search className="h-6 w-6" />
          </button>
        </div>
        {showSearch ? (
          <div className="px-3 pb-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Game name"
              className="w-full rounded-lg border border-dep-border bg-transparent px-3 py-2 text-[14px] outline-none"
            />
          </div>
        ) : null}

        <div className="px-3">
          {rows.length === 0 ? (
            <NoData />
          ) : (
            <ul className="mt-1 space-y-2">
              {rows.map((b) => {
                const v = b.payout - b.stake;
                return (
                  <li key={b.id} className="rounded-xl border border-dep-border p-3 text-[13px]">
                    <div className="flex items-center justify-between">
                      <span className="font-bold">{b.game}</span>
                      <span className={`font-extrabold ${v >= 0 ? "text-rec-green" : "text-dep-red"}`}>
                        {v >= 0 ? "+" : "-"}{fmt(Math.abs(v))}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-dep-muted">
                      <span>{b.provider}</span>
                      <span>Bet: {fmt(b.stake)}</span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between text-dep-muted">
                      <span>{formatTime(b.createdAt)}</span>
                      <span>{b.status === "pending" ? "Pending" : "Settled"}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-16 z-30 mx-auto grid max-w-md grid-cols-2 gap-x-4 border-t border-dep-border bg-dep-card px-6 py-2 text-[14px]">
        {[
          ["Bet amount", betAmount],
          ["Valid bet", valid],
          ["Winnings", winnings],
          ["Profit and loss", pl],
        ].map(([k, v]) => (
          <div key={parseMigrationValue1(k)}>
            <p>{k}</p>
            <p className={`font-bold ${(parseMigrationValue2(v)) < 0 ? "text-dep-red" : "text-rec-green"}`}>{fmt(parseMigrationValue3(v))}</p>
          </div>
        ))}
      </div>

      <SupportButton />
      <BottomNav />
    </div>
  );
}

const p = (d: Date) => `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}`;

function parseMigrationValue1(input: unknown): string {
  
  if (!migrationScoped38(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue2(input: unknown): number {
  
  if (!migrationScoped39(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue3(input: unknown): number {
  
  if (!migrationScoped40(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationScoped38(value: unknown): value is string { return typeof value === "string"; }

function migrationScoped39(value: unknown): value is number { return (typeof value === "number" && Number.isFinite(value)); }

function migrationScoped40(value: unknown): value is number { return (typeof value === "number" && Number.isFinite(value)); }
