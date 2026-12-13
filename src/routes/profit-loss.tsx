import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { NoData, RecordShell } from "@/components/records/RecordShell";
import { Dropdown } from "@/components/records/Dropdown";
import type { DayRange } from "@/components/records/DateRangeChip";
import { DateRangeChip } from "@/components/records/DateRangeChip";
import type { RangeTab } from "@/lib/user-data";
import { formatTime, getBets, inRange, rangeLabel } from "@/lib/user-data";

export const Route = createFileRoute("/profit-loss")({
  component: ProfitLossPage,
  head: () => ({
    meta: [
      { title: "Profit And Loss — raxclub1.world" },
      {
        name: "description",
        content: "raxclub1.world Profit And Loss — দৈনিক বেট, জয়, লস ও নেট প্রফিটের হিসাব।",
      },
      { property: "og:title", content: "Profit And Loss — raxclub1.world" },
      { property: "og:description", content: "আপনার বেটিং প্রফিট ও লসের পূর্ণ হিসাব।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const resultOptions = ["All", "Profit", "Loss"] as const;
const sortOptions = ["Newest", "Oldest", "Amount ↓", "Amount ↑"] as const;

type Result = (typeof resultOptions)[number];
type Sort = (typeof sortOptions)[number];

function ProfitLossPage() {
  const [tab, setTab] = useState<RangeTab>("today");
  const [result, setResult] = useState<Result>("All");
  const [sort, setSort] = useState<Sort>("Newest");
  const [range, setRange] = useState<DayRange | null>(null);
  const [bets] = useState(() => getBets());

  const onTab = (t: RangeTab) => {
    setTab(t);
    setRange(null);
  };

  const rows = useMemo(() => {
    const filtered = bets.filter((b) => {
      const okDate = range
        ? new Date(b.createdAt) >= range.start && new Date(b.createdAt) <= range.end
        : inRange(b.createdAt, tab);
      const pl = b.payout - b.stake;
      return okDate && (result === "All" || (result === "Profit" ? pl >= 0 : pl < 0));
    });
    const sorted = [...filtered];
    sorted.sort((a, b) => {
      if (sort === "Newest") return b.createdAt.localeCompare(a.createdAt);
      if (sort === "Oldest") return a.createdAt.localeCompare(b.createdAt);
      const pa = Math.abs(a.payout - a.stake);
      const pb = Math.abs(b.payout - b.stake);
      return sort === "Amount ↓" ? pb - pa : pa - pb;
    });
    return sorted;
  }, [bets, tab, range, result, sort]);

  const staked = rows.reduce((s, b) => s + b.stake, 0);
  const payout = rows.reduce((s, b) => s + b.payout, 0);
  const net = payout - staked;

  return (
    <RecordShell
      title="Profit And Loss"
      tab={tab}
      onTab={onTab}
      filters={
        <>
          <Dropdown value={result} options={resultOptions} onChange={setResult} />
          <Dropdown value={sort} options={sortOptions} onChange={setSort} />
        </>
      }
      dateChip={
        <DateRangeChip range={range} fallbackLabel={rangeLabel(tab)} onChange={setRange} />
      }
      footerLabel="নেট পরিমাণ:"
      footerValue={`${net >= 0 ? "+" : "-"}৳${Math.abs(net).toLocaleString("en-US")}`}
      footerTone="green"
    >
      <div className="mt-3 grid grid-cols-3 gap-2">
        {[
          { label: "মোট বেট", value: staked },
          { label: "মোট পেআউট", value: payout },
          { label: "নেট", value: net },
        ].map((s) => (
          <div key={s.label} className="rounded-xl border border-dep-border p-2.5 text-center">
            <p className="text-[11px] text-dep-muted">{s.label}</p>
            <p
              className={`text-[14px] font-extrabold ${
                s.label === "নেট" && s.value < 0 ? "text-dep-red" : "text-dep-text"
              }`}
            >
              ৳{s.value.toLocaleString("en-US")}
            </p>
          </div>
        ))}
      </div>

      {rows.length === 0 ? (
        <NoData />
      ) : (
        <ul className="mt-3 space-y-2">
          {rows.map((b) => {
            const pl = b.payout - b.stake;
            return (
              <li key={b.id} className="rounded-xl border border-dep-border p-3 text-[13px]">
                <div className="flex items-center justify-between">
                  <span className="font-bold">{b.game}</span>
                  <span className={pl >= 0 ? "text-rec-green" : "text-dep-red"}>
                    {pl >= 0 ? "+" : "-"}৳{Math.abs(pl).toLocaleString("en-US")}
                  </span>
                </div>
                <p className="mt-0.5 text-dep-muted">{formatTime(b.createdAt)}</p>
              </li>
            );
          })}
        </ul>
      )}
    </RecordShell>
  );
}
