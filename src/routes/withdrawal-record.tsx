import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ClipboardList } from "lucide-react";
import bkashLogo from "@/assets/v81-restored-bkash-circle-v2.png.asset.json";
import nagadLogo from "@/assets/v81-restored-nagad-circle-v2.png.asset.json";
import type { MoneyRecord, RangeTab } from "@/lib/user-data";
import {
  displayOrderId,
  getPhone,
  getWithdrawals,
  inRange,
  purgeWithdrawalsBefore,
  rangeLabel,
  setWithdrawalStatus,
} from "@/lib/user-data";
import {
  backfillMyWithdrawals,
  getMyWithdrawalReset,
  listMyWithdrawals,
} from "@/lib/withdrawals.functions";
export const Route = createFileRoute("/withdrawal-record")({
  component: WithdrawalRecordPage,
  head: () => ({
    meta: [
      { title: "Withdrawal History — raxclub1.world" },
      {
        name: "description",
        content: "raxclub1.world Withdrawal History — উইথড্রয়ালের সময়, স্ট্যাটাস, অর্ডার নাম্বার ও পরিমাণ।",
      },
      { property: "og:title", content: "Withdrawal History — raxclub1.world" },
      { property: "og:description", content: "উইথড্রয়াল হিস্ট্রি এক জায়গায়।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const rangeTabs: { id: RangeTab; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "7days", label: "7-days" },
];

const statusLabel = (s: MoneyRecord["status"]) =>
  s === "success" ? "Withdrawal success" : s === "failed" ? "Withdrawal failed" : "Transferring";

const statusColor = (s: MoneyRecord["status"]) =>
  s === "success" ? "text-rec-green" : s === "failed" ? "text-dep-red" : "text-wr-pending";

const fmtTime = (iso: string) => {
  const d = new Date(iso);
  
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(
    d.getMinutes(),
  )}:${p(d.getSeconds())}`;
};

const methodOf = (channel: string) => {
  const c = channel.toLowerCase();
  const isNagad = c.includes("nagad") || channel.includes("নগদ");
  if (c.includes("easypaisa"))
    return { name: "Easypaisa", logo: "https://ossimg.yaywinpay.com/YAYWIN/payNameIcon/payNameIcon_202509012304262tyr.png" };
  if (c.includes("jazz"))
    return { name: "JazzCash", logo: "https://ossimg.yaywinpay.com/YAYWIN/payNameIcon/payNameIcon_20250901230417jrcm.png" };
  if (c.includes("usdt"))
    return { name: channel, logo: "https://images.3332395.com/mcs-images/bank_type/USDT/786_CN_1.png" };
  return isNagad
    ? { name: "Nagad", logo: nagadLogo.url }
    : { name: "Bkash", logo: bkashLogo.url };
};

function WithdrawalRecordPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<RangeTab>("today");
  const [date, setDate] = useState("");
  const [remarks, setRemarks] = useState<Record<string, string>>({});
  const [list, setList] = useState(() => getWithdrawals());

  /** Admin approvals/rejections live in the database — sync them into the local list. */
  useEffect(() => {
    const phone = getPhone();
    if (!phone) return;
    const sync = () => {
      void getMyWithdrawalReset({ data: { phone } })
        .catch(() => ({ reset_at: null }))
        .then(({ reset_at }) => {
          if (reset_at && purgeWithdrawalsBefore(phone, reset_at)) setList(getWithdrawals());
        });
      void listMyWithdrawals({ data: { phone } })
        .then((rows) => {
          const byOrder = new Map(rows.map((r) => [r.order_sn, r.status]));
          setRemarks(Object.fromEntries(rows.filter((r) => r.remark && r.remark !== "backfill").map((r) => [r.order_sn, r.remark])));
          let changed = false;
          const local = getWithdrawals();
          for (const rec of local) {
            const remote = byOrder.get(rec.order ?? "");
            if (remote && remote !== rec.status) {
              setWithdrawalStatus(rec.id, parseMigrationValue1(remote));
              changed = true;
            }
          }
          if (changed) setList(getWithdrawals());
        })
        .catch(() => undefined);
    };
    // Older withdrawals were only stored in this browser — push them to the
    // database once so the admin panel can approve the pending ones.
    const pending = getWithdrawals()
      .filter((r) => r.order)
      .slice(0, 200)
      .map((r) => ({
        order: parseMigrationValue2(r.order),
        phone: r.phone || phone,
        wallet: "",
        channel: r.channel,
        amount: r.amount ?? 0,
        status: r.status,
        createdAt: r.createdAt,
      }));
    void getMyWithdrawalReset({ data: { phone } })
      .catch(() => ({ reset_at: null }))
      .then(({ reset_at }) => {
        if (reset_at && purgeWithdrawalsBefore(phone, reset_at)) setList(getWithdrawals());
        const cut = reset_at ? new Date(reset_at).getTime() : 0;
        const rows = pending.filter((r) => new Date(r.createdAt).getTime() > cut);
        return rows.length
          ? backfillMyWithdrawals({ data: { rows } }).catch(() => undefined)
          : undefined;
      })
      .then(sync);
    const timer = window.setInterval(sync, 8000);
    return () => window.clearInterval(timer);
  }, []);



  const rows = useMemo(
    () =>
      list.filter((r) => {
        return date ? r.createdAt.slice(0, 10) === date : inRange(r.createdAt, tab);
      }),
    [list, tab, date],
  );

  const total = rows.reduce((sum, row) => sum + row.amount || 0, 0);

  return (
    <div className="min-h-screen bg-wr-bg pb-20 text-dep-text">
      <header className="flex items-center gap-2 bg-wr-header px-4 py-4 text-dep-card">
        <button
          type="button"
          aria-label="ব্যাক"
          onClick={() => navigate({ to: "/withdrawal" })}
          className="text-dep-card active:scale-90"
        >
          <ChevronLeft className="h-6 w-6" strokeWidth={2.5} />
        </button>
        <h1 className="flex-1 text-center text-[20px] font-semibold">Withdrawal Record</h1>
        <ClipboardList className="h-6 w-6" />
      </header>

      <div className="mx-auto w-full max-w-md">
        <div className="grid grid-cols-3 border-b border-dep-border bg-dep-card">
          {rangeTabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => { setTab(item.id); setDate(""); }}
              className={`relative py-4 text-[17px] font-medium ${tab === item.id ? "text-rec-blue" : "text-dep-text"}`}
            >
              {item.label}
              {tab === item.id ? <span className="absolute inset-x-0 bottom-0 h-0.5 bg-rec-blue" /> : null}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-8 bg-wr-filter px-4 py-2">
          <span className="rounded-lg border border-rec-blue px-5 py-2 text-[15px] text-rec-blue">All</span>
          <label className="relative flex items-center gap-2 rounded-lg border border-rec-blue px-3 py-2 text-[15px] text-rec-blue">
            <CalendarDays className="h-5 w-5" />
            <span>{date ? date.slice(5).replace("-", "/") : rangeLabel(tab)}</span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              aria-label="তারিখ বাছাই"
            />
          </label>
        </div>

        {rows.length === 0 ? (
          <div className="mt-14 flex items-center justify-center gap-3 px-12 text-dep-muted">
            <span className="h-px flex-1 bg-dep-muted" />
            <p className="whitespace-nowrap text-[16px]">No more records</p>
            <span className="h-px flex-1 bg-dep-muted" />
          </div>
        ) : (
          <ul className="divide-y border-t border-dep-border bg-dep-card">
            {rows.map((r) => {
              const method = methodOf(r.channel);
              const orderId = displayOrderId(r.order ?? r.id);
              return (
                <li key={r.id} className="px-4 py-5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2 text-[18px] font-bold">
                      <img src={method.logo} alt="" className="h-6 w-6 object-contain" />
                      {method.name}
                    </span>
                    <time className="text-[15px]">{fmtTime(r.createdAt)}</time>
                  </div>

                  <dl className="mt-5 space-y-4 rounded-xl bg-wr-filter p-3 text-[16px]">
                    <div className="flex gap-4"><dt>Withdrawal Type :</dt><dd>E-wallet</dd></div>
                    <div className="flex gap-4"><dt>ORDER ID :</dt><dd>{orderId}</dd></div>
                    <div className="flex gap-4"><dt>Remarks :</dt><dd className={r.status === "failed" ? "text-dep-red" : undefined}>{r.status === "failed" ? remarks[r.order ?? ""] ?? "" : ""}</dd></div>
                  </dl>

                  <div className="mt-3 flex items-end justify-between gap-4">
                    <div>
                      <p className="text-[16px]">Amount</p>
                      <p className="mt-1 text-[19px] text-dep-red">
                        {r.amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[16px]">Status</p>
                      <p className={`mt-1 text-[17px] ${statusColor(r.status)}`}>{statusLabel(r.status)}</p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {rows.length > 0 ? (
          <div className="flex items-center justify-center gap-3 px-12 py-7 text-dep-muted">
            <span className="h-px flex-1 bg-dep-muted" />
            <p className="whitespace-nowrap text-[16px]">No more records</p>
            <span className="h-px flex-1 bg-dep-muted" />
          </div>
        ) : null}
      </div>

      <footer className="fixed inset-x-0 bottom-0 z-20 border-t border-dep-border bg-dep-card px-6 py-4">
        <div className="mx-auto flex max-w-md items-center justify-between text-[18px]">
          <span>Total:</span>
          <span>{total.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
        </div>
      </footer>
    </div>
  );
}

const p = (n: number) => String(n).padStart(2, "0");

function parseMigrationValue1(input: unknown): MoneyRecord["status"] {
  
  if (!migrationScoped14(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue2(input: unknown): string {
  
  if (!migrationScoped15(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationScoped14(value: unknown): value is MoneyRecord["status"] { return (value === "success" || value === "pending" || value === "failed"); }

function migrationScoped15(value: unknown): value is string { return typeof value === "string"; }
