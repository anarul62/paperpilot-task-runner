import { useMemo, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Copy, Search, X } from "lucide-react";
import { toast } from "@/lib/i18n/toast";
import type { MoneyRecord } from "@/lib/user-data";

type Status = MoneyRecord["status"];
type View = "pending" | "success" | "failed" | "all";


const gatewayOf = (channel: string) => {
  const c = (channel || "").toLowerCase();
  if (c.includes("bep")) return "USDT-BEP20";
  if (c.includes("usdt") || c.includes("trc")) return "USDT-TRC20";
  return channel || "—";
};

/** "17-10-2026 13:04:24" */
const fmt = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  
  return `${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};
const dayKey = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

function CopyBtn({ value }: { value: string }) {
  if (!value || value === "—") return null;
  return (
    <button
      type="button"
      aria-label="Copy"
      onClick={() => {
        void navigator.clipboard?.writeText(value);
        toast.success("Copied");
      }}
      className="ml-2 inline-grid h-7 w-7 shrink-0 place-items-center rounded-md border border-adm-blue text-adm-blue active:scale-90"
    >
      <Copy className="h-3.5 w-3.5" />
    </button>
  );
}

function StatusPill({ status }: { status: Status }) {
  const cls =
    status === "success"
      ? "bg-adm-green/15 text-adm-green"
      : status === "failed"
        ? "bg-destructive/15 text-destructive"
        : "bg-adm-amber/20 text-adm-ink";
  return (
    <span className={`rounded-md px-2.5 py-1 text-[12px] font-bold ${cls}`}>
      {status === "success" ? "Approved" : status === "failed" ? "Rejected" : "Pending"}
    </span>
  );
}

export function AdminRequestTable({
  title,
  rows,
  kind,
  uidByPhone,
  lockedView,
  onApprove,
  onReject,
}: {
  title: string;
  rows: MoneyRecord[];
  kind: "deposit" | "withdrawal";
  uidByPhone?: Record<string, string>;
  /** Fixes the list to one status (e.g. Withdraw Sent / Reject pages). */
  lockedView?: View;
  onApprove: (rec: MoneyRecord, approvedBy?: string) => void;
  onReject: (rec: MoneyRecord, remark?: string) => void;
}) {
  const [view, setView] = useState<View>(lockedView ?? "pending");
  const [dayInput, setDayInput] = useState("");
  const [day, setDay] = useState("");
  const [query, setQuery] = useState("");
  const [perPage, setPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const agentByRow: Record<string, string> = {};
  const [busy, setBusy] = useState<Record<string, boolean>>({});

  const activeView = lockedView ?? view;
  const uidOf = (r: MoneyRecord) => r.clientUid || (r.phone ? uidByPhone?.[r.phone] : "") || r.phone || "—";

  const counts = useMemo(
    () => ({
      pending: rows.filter((r) => r.status === "pending").length,
      success: rows.filter((r) => r.status === "success").length,
      failed: rows.filter((r) => r.status === "failed").length,
      all: rows.length,
    }),
    [rows],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (activeView !== "all" && r.status !== activeView) return false;
      if (day && dayKey(r.createdAt) !== day) return false;
      if (!q) return true;
      return [uidOf(r), r.phone ?? "", r.order ?? "", r.trxId ?? "", r.wallet ?? "", String(r.amount)]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, activeView, day, query, uidByPhone]);

  const pages = Math.max(1, Math.ceil(filtered.length / perPage));
  const current = Math.min(page, pages);
  const shown = filtered.slice((current - 1) * perPage, current * perPage);
  const total = filtered.reduce((s, r) => s + (r.amount || 0), 0);

  const act = (r: MoneyRecord, fn: () => void) => {
    if (busy[r.id]) return;
    setBusy((b) => ({ ...b, [r.id]: true }));
    fn();
    window.setTimeout(() => setBusy((b) => ({ ...b, [r.id]: false })), 1500);
  };

  const tabs: { id: View; label: string }[] = [
    { id: "pending", label: "Pending" },
    { id: "success", label: "Approved" },
    { id: "failed", label: "Rejected" },
    { id: "all", label: "All" },
  ];

  const th = "whitespace-nowrap px-4 py-4 text-left text-[12px] font-bold uppercase tracking-wide text-adm-ink/70";
  const td = "whitespace-nowrap px-4 py-3.5 text-[14px] text-adm-ink";

  return (
    <section className="rounded-2xl border border-adm-border bg-adm-panel text-adm-ink shadow-[0_2px_12px_-6px_rgba(15,23,42,0.18)]">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-5 sm:px-7">
        <h2 className="text-[22px] font-semibold">{title}</h2>
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setDay(dayInput);
            setPage(1);
          }}
        >
          <input
            type="date"
            value={dayInput}
            onChange={(e) => setDayInput(e.target.value)}
            aria-label="Date"
            className="h-11 rounded-lg border px-3 text-[14px] outline-none"
          />
          <button type="submit" className="h-10 rounded-lg bg-adm-blue px-4 text-[14px] font-bold">
            Search
          </button>
          {day ? (
            <button
              type="button"
              aria-label="Clear date"
              onClick={() => {
                setDay("");
                setDayInput("");
              }}
              className="grid h-10 w-10 place-items-center rounded-lg bg-adm-red-dark"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </form>
      </div>

      {!lockedView ? (
        <div className="mt-4 flex gap-2 overflow-x-auto px-4 sm:px-7">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setView(t.id);
                setPage(1);
              }}
              className={`shrink-0 rounded-lg px-3.5 py-2 text-[13px] font-bold ${
                view === t.id ? "bg-adm-blue" : "bg-adm-red-dark text-adm-ink"
              }`}
            >
              {t.label} <span className="opacity-80">({counts[t.id]})</span>
            </button>
          ))}
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-7">
        <p className="text-[13px] text-adm-ink/70">
          Total: <span className="font-bold text-adm-ink">{filtered.length}</span> · Amount:{" "}
          <span className="font-bold text-adm-ink">৳ {total.toLocaleString("en-US", { maximumFractionDigits: 2 })}</span>
        </p>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 text-[14px] text-adm-ink/70">
            Show
            <select
              value={perPage}
              onChange={(e) => {
                setPerPage(Number(e.target.value));
                setPage(1);
              }}
              className="h-10 rounded-lg border px-2 text-[14px] outline-none"
            >
              {[10, 25, 50, 100].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-adm-ink/40" />
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search User"
              aria-label="Search User"
              className="h-10 w-44 rounded-lg border pl-9 pr-3 text-[14px] outline-none sm:w-56"
            />
          </div>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[980px] border-collapse">
          <thead className="bg-adm-red-dark">
            <tr>
              <th className={th}>#</th>
              <th className={th}>User ID</th>
              <th className={th}>{kind === "deposit" ? "Gateway Name" : "Withdraw Type"}</th>
              <th className={th}>Amount</th>
              <th className={th}>Order ID</th>
              <th className={th}>{kind === "deposit" ? "UTR No" : "Wallet No"}</th>
              <th className={th}>Date</th>
              <th className={th}>{activeView === "pending" ? "Action" : "Status"}</th>
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-[14px] text-adm-ink/60">
                  No requests found
                </td>
              </tr>
            ) : null}
            {shown.map((r, i) => {
              const uid = uidOf(r);
              const gateway = kind === "deposit" ? gatewayOf(r.channel) : (r.channel || "—").toUpperCase();
              const [refNo, refName] = (kind === "deposit" ? r.trxId || "—" : r.wallet || "—").split(" | ");
              const ref = refNo || "—";
              const order = r.order || r.id;
              return (
                <tr key={r.id} className="border-t border-adm-border">
                  <td className={td}>{(current - 1) * perPage + i + 1}</td>
                  <td className={td}>
                    <span className="inline-flex items-center">
                      {uid}
                      <CopyBtn value={uid} />
                    </span>
                  </td>
                  <td className={td}>
                    <span className="inline-flex items-center">
                      {gateway}
                      <CopyBtn value={gateway} />
                    </span>
                  </td>
                  <td className={`${td} font-semibold`}>{r.amount.toFixed(2)}</td>
                  <td className={td}>
                    <span className="inline-flex items-center">
                      {order}
                      <CopyBtn value={order} />
                    </span>
                  </td>
                  <td className={td}>
                    <span className="inline-flex items-center">
                      {ref}
                      <CopyBtn value={ref} />
                    </span>
                    {refName ? <div className="text-[12px] font-semibold text-adm-ink/70">Name: {refName}</div> : null}
                  </td>
                  <td className={td}>{fmt(r.createdAt)}</td>
                  <td className={td}>
                    {r.status === "pending" ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busy[r.id]}
                          onClick={() => act(r, () => onApprove(r, agentByRow[r.id] ?? ""))}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-adm-blue px-3.5 text-[13px] font-bold disabled:opacity-50"
                        >
                          <Check className="h-4 w-4" /> Approve
                        </button>
                        <button
                          type="button"
                          disabled={busy[r.id]}
                          onClick={() => {
                            if (kind === "withdrawal") {
                              const remark = window.prompt("Reject remark (user will see this reason):", "");
                              if (remark === null) return;
                              act(r, () => onReject(r, remark.trim()));
                            } else act(r, () => onReject(r));
                          }}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-destructive px-3.5 text-[13px] font-bold text-destructive-foreground disabled:opacity-50"
                        >
                          <X className="h-4 w-4" /> Reject
                        </button>
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-2">
                        <StatusPill status={r.status} />
                        {r.approvedBy ? (
                          <span className="rounded-md bg-adm-blue/10 px-2 py-1 text-[12px] font-bold text-adm-blue">
                            {r.approvedBy}
                          </span>
                        ) : null}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between gap-3 px-4 py-4 sm:px-7">
        <p className="text-[13px] text-adm-ink/70">
          Showing {filtered.length ? (current - 1) * perPage + 1 : 0} to{" "}
          {Math.min(current * perPage, filtered.length)} of {filtered.length} entries
        </p>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Previous Page"
            disabled={current <= 1}
            onClick={() => setPage(current - 1)}
            className="grid h-9 w-9 place-items-center rounded-lg bg-adm-red-dark disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[56px] text-center text-[13px] font-bold">
            {current} / {pages}
          </span>
          <button
            type="button"
            aria-label="Next page"
            disabled={current >= pages}
            onClick={() => setPage(current + 1)}
            className="grid h-9 w-9 place-items-center rounded-lg bg-adm-red-dark disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </section>
  );
}

const p = (n: number) => String(n).padStart(2, "0");


