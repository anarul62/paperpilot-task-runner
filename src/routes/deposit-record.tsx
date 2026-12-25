import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Copy } from "lucide-react";
import { toast } from "@/lib/i18n/toast";

import { NoData, RecordShell } from "@/components/records/RecordShell";
import { Dropdown } from "@/components/records/Dropdown";
import type { DayRange } from "@/components/records/DateRangeChip";
import { DateRangeChip } from "@/components/records/DateRangeChip";
import type { MoneyRecord, RangeTab } from "@/lib/user-data";
import {
  getDeposits,
  getPhone,
  inRange,
  isDemoAccount,
  rangeLabel,
  refreshBalanceFromDb,
  setDepositStatusByOrder,
} from "@/lib/user-data";
import { getOrderStatuses, listMyDeposits } from "@/lib/lgpay.functions";


const fmtTime = (iso: string) => {
  const d = new Date(iso);
  
  let h = d.getHours();
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(h)}:${p(
    d.getMinutes(),
  )} ${ampm}`;
};


export const Route = createFileRoute("/deposit-record")({
  component: DepositRecordPage,
  head: () => ({
    meta: [
      { title: "Deposit Record — raxclub1.world" },
      {
        name: "description",
        content: "raxclub1.world Deposit Record — আপনার সব ডিপোজিটের তারিখ, চ্যানেল ও পরিমাণ দেখুন।",
      },
      { property: "og:title", content: "Deposit Record — raxclub1.world" },
      { property: "og:description", content: "ডিপোজিট হিস্ট্রি ও মোট পরিমাণ এক জায়গায়।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const statusOptions = ["All", "Pending", "Approved", "Rejected"] as const;
const sortOptions = ["Newest", "Oldest", "Amount ↓", "Amount ↑"] as const;

type Status = (typeof statusOptions)[number];
type Sort = (typeof sortOptions)[number];

const statusLabel = (s: "success" | "pending" | "failed"): Status =>
  s === "success" ? "Approved" : s === "failed" ? "Rejected" : "Pending";

function DepositRecordPage() {
  const [tab, setTab] = useState<RangeTab>("today");
  const [status, setStatus] = useState<Status>("All");
  const [sort, setSort] = useState<Sort>("Newest");
  const [range, setRange] = useState<DayRange | null>(null);
  const [list, setList] = useState(() => getDeposits());

  useEffect(() => {
    let stop = false;
    const sync = async () => {
      const current = getDeposits();
      const pending = current
        .filter((r) => r.status === "pending" && r.order && r.order.length >= 4)
        .map((r) => parseMigrationValue1(r.order))
        .slice(0, 50);
      if (pending.length > 0) {
        try {
          const rows = await getOrderStatuses({ data: { orderSns: pending } });
          if (stop) return;
          let credited = false;
          for (const row of rows) {
            // Complete only when the money actually reached the balance.
            if (row.status === "paid" && row.credited) {
              setDepositStatusByOrder(row.order_sn, "success");
              credited = true;
            } else if (row.status === "failed") {
              setDepositStatusByOrder(row.order_sn, "failed");
            }
          }
          if (credited) await refreshBalanceFromDb();
        } catch {
          /* offline / server hiccup — keep showing Pending */
        }
      }
      // Demo accounts: the database is the source of truth so admin-created
      // rows show up instantly and a reset really empties the history.
      if (isDemoAccount()) {
        const phone = getPhone();
        if (phone) {
          try {
            const rows = await listMyDeposits({ data: { phone } });
            if (stop) return;
            const remote: MoneyRecord[] = rows.map((r): MoneyRecord => ({
              id: r.order_sn,
              order: r.order_sn,
              channel: r.method_label || r.trade_type || "",
              amount: r.amount ?? 0,
              createdAt: r.created_at,
              status: (r.status === "paid"
                ? "success"
                : r.status === "failed"
                  ? "failed"
                  : "pending"),
              ...(r.trx_id ? { trxId: r.trx_id } : {}),
              remote: true,
            }));
            // Locally created demo rows (Manual Deposit Request) must stay
            // visible until the admin Reset clears them.
            const seen = new Set(remote.map((r) => r.order));
            const local = getDeposits().filter((r) => !seen.has(r.order ?? r.id));
            setList([...remote, ...local]);
            return;
          } catch {
            /* fall back to local rows */
          }
        }
      }
      if (!stop) setList(getDeposits());

    };
    void sync();
    const id = window.setInterval(() => void sync(), 4000);
    window.addEventListener("focus", () => void sync());
    return () => {
      stop = true;
      window.clearInterval(id);
    };
  }, []);


  const onTab = (t: RangeTab) => {
    setTab(t);
    setRange(null);
  };

  const rows = useMemo(() => {
    const filtered = list.filter((r) => {
      const okDate = range
        ? new Date(r.createdAt) >= range.start && new Date(r.createdAt) <= range.end
        : inRange(r.createdAt, tab);
      return okDate && (status === "All" || statusLabel(r.status) === status);
    });
    const sorted = [...filtered];
    sorted.toSorted((a, b) => {
      if (sort === "Newest") return b.createdAt.localeCompare(a.createdAt);
      if (sort === "Oldest") return a.createdAt.localeCompare(b.createdAt);
      if (sort === "Amount ↓") return b.amount - a.amount;
      return a.amount - b.amount;
    });
    return sorted;
  }, [list, tab, range, status, sort]);

  const total = rows.filter((r) => r.status === "success").reduce((s, r) => s + r.amount, 0);

  return (
    <RecordShell
      title="Deposit Record"
      tab={tab}
      onTab={onTab}
      filters={
        <>
          <Dropdown value={status} options={statusOptions} onChange={setStatus} />
          <Dropdown value={sort} options={sortOptions} onChange={setSort} />
        </>
      }
      dateChip={
        <DateRangeChip range={range} fallbackLabel={rangeLabel(tab)} onChange={setRange} />
      }
      footerLabel="Total amount:"
      footerValue={`৳${total.toLocaleString("en-US")}`}
    >
      {rows.length === 0 ? (
        <NoData />
      ) : (
        <ul className="mt-3 space-y-3">
          {rows.map((r) => (
            <li key={r.id} className="rounded-2xl bg-dep-card p-3 shadow-sm">
              <div className="flex items-center justify-between border-b border-dep-border pb-3">
                <span className="rounded-lg bg-rec-green px-3 py-1.5 text-[15px] font-bold text-dep-card">
                  Deposit
                </span>
                <span
                  className={`text-[17px] font-bold ${
                    r.status === "success"
                      ? "text-rec-green"
                      : r.status === "failed"
                        ? "text-dep-red"
                        : "text-rw-orange"
                  }`}
                >
                  {r.status === "success"
                    ? "Complete"
                    : r.status === "failed"
                      ? "Failed"
                      : "Pending"}
                </span>
              </div>
              <dl className="mt-2 space-y-2 text-[15px]">
                <div className="flex items-center justify-between">
                  <dt className="text-dep-muted">Balance</dt>
                  <dd className="font-bold text-rw-orange">
                    ৳{r.amount.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-dep-muted">Type</dt>
                  <dd className="font-semibold">{r.type ?? r.channel}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-dep-muted">Time</dt>
                  <dd>{fmtTime(r.createdAt)}</dd>
                </div>
                <div className="flex items-start justify-between gap-2">
                  <dt className="text-dep-muted">Order number</dt>
                  <dd className="flex items-start gap-2">
                    <span className="break-all text-right font-medium">{r.order ?? r.id}</span>
                    <button
                      type="button"
                      aria-label="অর্ডার নাম্বার কপি"
                      onClick={() => {
                        void navigator.clipboard?.writeText(r.order ?? r.id);
                        toast.success("কপি হয়েছে");
                      }}
                      className="shrink-0 text-dep-muted active:scale-90"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                  </dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      )}

    </RecordShell>
  );
}

const p = (n: number) => String(n).padStart(2, "0");

function parseMigrationValue1(input: unknown): string {
  
  if (!migrationScoped35(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationScoped35(value: unknown): value is string { return typeof value === "string"; }
