import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, ChevronDown, ChevronLeft, Dices, X } from "lucide-react";
import { NoData } from "@/components/records/RecordShell";
import { Dropdown } from "@/components/records/Dropdown";
import type { DayRange } from "@/components/records/DateRangeChip";
import { DateRangeChip } from "@/components/records/DateRangeChip";
import { BottomNav } from "@/components/home/BottomNav";
import { SupportButton } from "@/components/SupportButton";
import type { MoneyRecord, RangeTab } from "@/lib/user-data";
import { formatTime, getCurrentAccount, getDeposits, getWithdrawals, inRange, rangeLabel } from "@/lib/user-data";
import { getMyBets } from "@/lib/my-bets.functions";

export const Route = createFileRoute("/account-record")({
  component: TransactionHistoryPage,
  head: () => ({
    meta: [
      { title: "Transaction History — raxclub1.world" },
      {
        name: "description",
        content: "raxclub1.world Transaction History — ডিপোজিট, উইথড্র, বেটিং, জয় ও বোনাস সব লেনদেন তারিখ অনুযায়ী দেখুন।",
      },
      { property: "og:title", content: "Transaction History — raxclub1.world" },
      { property: "og:description", content: "সব লেনদেন এক জায়গায় — ধরন ও তারিখ অনুযায়ী ফিল্টার।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const types = ["All", "Deposit", "Withdrawal", "Betting", "Winning", "Bonus"] as const;
type TxType = (typeof types)[number];
const statusOptions = ["All", "Pending", "Success", "Failed"] as const;
const sortOptions = ["Newest", "Oldest", "Amount ↓", "Amount ↑"] as const;
type Status = (typeof statusOptions)[number];
type Sort = (typeof sortOptions)[number];
const tabs: { id: RangeTab; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "7days", label: "7-days" },
];

type Row = {
  id: string;
  type: Exclude<TxType, "All">;
  title: string;
  status: string;
  signed: number;
  createdAt: string;
};

const statusOf = (s: MoneyRecord["status"]) => (s === "success" ? "Success" : s === "failed" ? "Failed" : "Pending");
const fmt = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function localRows(): Row[] {
  return [
    ...getDeposits().map<Row>((r) => ({
      id: `d${r.id}`,
      type: "Deposit",
      title: r.channel,
      status: statusOf(r.status),
      signed: r.amount,
      createdAt: r.createdAt,
    })),
    ...getWithdrawals().map<Row>((r) => ({
      id: `w${r.id}`,
      type: "Withdrawal",
      title: r.channel,
      status: statusOf(r.status),
      signed: -r.amount,
      createdAt: r.createdAt,
    })),
  ];
}

function TransactionHistoryPage() {
  const navigate = useNavigate();
  const [type, setType] = useState<TxType>("All");
  const [sheet, setSheet] = useState(false);
  const [range, setRange] = useState<DayRange | null>(null);
  const [tab, setTab] = useState<RangeTab>("today");
  const [status, setStatus] = useState<Status>("All");
  const [sort, setSort] = useState<Sort>("Newest");
  const [all, setAll] = useState<Row[]>(localRows);

  useEffect(() => {
    const acc = getCurrentAccount();
    if (!acc) return;
    const since = new Date(Date.now() - 60 * 86400000).toISOString();
    void getMyBets({ data: { phone: acc.phone, password: acc.password || "", since } })
      .then((list) => {
        const extra: Row[] = [];
        for (const b of list) {
          if (b.stake > 0)
            extra.push({ id: `b${b.id}`, type: "Betting", title: b.game, status: "Success", signed: -b.stake, createdAt: b.createdAt });
          if (b.payout > 0)
            extra.push({ id: `p${b.id}`, type: "Winning", title: b.game, status: "Success", signed: b.payout, createdAt: b.createdAt });
        }
        setAll([...localRows(), ...extra]);
      })
      .catch(() => {});
  }, []);

  const rows = useMemo(
    () =>
      all
        .filter((r) => {
          const okDate = range
            ? new Date(r.createdAt) >= range.start && new Date(r.createdAt) <= range.end
            : inRange(r.createdAt, tab);
          return okDate && (type === "All" || r.type === type) && (status === "All" || r.status === status);
        })
        .toSorted((a, b) => {
          if (sort === "Newest") return b.createdAt.localeCompare(a.createdAt);
          if (sort === "Oldest") return a.createdAt.localeCompare(b.createdAt);
          const d = Math.abs(a.signed) - Math.abs(b.signed);
          return sort === "Amount ↑" ? d : -d;
        }),
    [all, range, type, tab, status, sort],
  );

  const net = rows.reduce((sum, r) => sum + r.signed, 0);

  return (
    <div className="min-h-screen bg-dep-card pb-24 text-dep-text">
      <header className="flex items-center gap-2 bg-rec-head px-3 py-3">
        <button type="button" aria-label="ব্যাক" onClick={() => navigate({ to: "/account" })} className="text-rec-gold active:scale-90">
          <ChevronLeft className="h-6 w-6" strokeWidth={3} />
        </button>
        <h1 className="flex-1 text-center text-[17px] font-bold text-rec-gold">Transaction History</h1>
        <span className="w-6" />
      </header>

      <div className="mx-auto w-full max-w-md">
        <div className="flex flex-wrap items-center gap-2 border-b border-dep-border px-2 py-2">
          <button
            type="button"
            onClick={() => setSheet(true)}
            className="flex items-center gap-1 rounded-lg border border-dep-border px-3 py-1.5 text-[14px]"
          >
            {type}
            <ChevronDown className="h-4 w-4" />
          </button>
          {tabs.map((t) => {
            const on = !range && tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setRange(null);
                }}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[14px] ${
                  on ? "bg-rec-blue text-dep-card" : "border border-dep-border"
                }`}
              >
                {on ? <CheckCircle2 className="h-4 w-4" /> : null}
                {t.label}
              </button>
            );
          })}
          <Dropdown value={status} options={statusOptions} onChange={setStatus} />
          <Dropdown value={sort} options={sortOptions} onChange={setSort} />
          <DateRangeChip range={range} fallbackLabel={rangeLabel(tab)} onChange={setRange} />
        </div>

        <div className="px-3">
          {rows.length === 0 ? (
            <NoData />
          ) : (
            <ul className="mt-3 space-y-2">
              {rows.map((r) => (
                <li key={r.id} className="rounded-xl border border-dep-border p-3 text-[13px]">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">
                      {r.type} · {r.title}
                    </span>
                    <span className={`font-extrabold ${r.signed >= 0 ? "text-rec-green" : "text-dep-red"}`}>
                      {r.signed >= 0 ? "+" : "-"}৳{fmt(Math.abs(r.signed))}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between text-dep-muted">
                    <span>{formatTime(r.createdAt)}</span>
                    <span
                      className={
                        r.status === "Success" ? "text-rec-green" : r.status === "Failed" ? "text-dep-red" : "text-rw-orange"
                      }
                    >
                      {r.status}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-6 flex items-center justify-between border-t border-dep-border pt-3">
            <span className="text-[15px] font-bold">Net Amount:</span>
            <span className={`text-[15px] font-extrabold ${net >= 0 ? "text-rec-green" : "text-dep-red"}`}>
              {net >= 0 ? "+" : "-"}৳{fmt(Math.abs(net))}
            </span>
          </div>
        </div>
      </div>

      {sheet ? (
        <div className="fixed inset-0 z-50 flex items-end bg-black/50" role="button" tabIndex={0} aria-label="Close dialog" onClick={(event) => { if (event.target === event.currentTarget) { setSheet(false); } }} onKeyDown={(event) => { if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) { setSheet(false); } }}>
          <div className="mx-auto w-full max-w-md bg-dep-card" >
            <div className="flex items-center justify-between border-b border-dep-border px-4 py-3 text-dep-muted">
              <span>Please select the transaction type</span>
              <button type="button" aria-label="Close" onClick={() => setSheet(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            {types.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setType(t);
                  setSheet(false);
                }}
                className={`flex w-full items-center gap-3 border-b border-dep-border px-4 py-3 text-[16px] ${
                  t === type ? "text-rec-blue" : ""
                }`}
              >
                <Dices className="h-5 w-5 text-dep-muted" />
                {t}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <SupportButton />
      <BottomNav />
    </div>
  );
}
