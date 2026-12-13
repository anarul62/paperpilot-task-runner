import { useEffect, useState } from "react";
import {
  BadgeCheck,
  BarChart3,
  Check,
  Download,
  Eye,
  EyeOff,
  Minus,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  User as UserIcon,
  UserCheck,
  UserX,
  Wallet as WalletIcon,
  X,
} from "lucide-react";
import { admInput } from "@/components/admin/AdminShell";
import type { Account } from "@/lib/user-data";

export function AdminUsers({
  users,
  onBalance,
  onToggleDemo,
  onToggleTest,
  onToggleManual,
  onDelete,
  onPassword,
  onCharge,
  onRefresh,
}: {
  users: Account[];
  onBalance: (phone: string, delta: number) => void;
  onToggleDemo: (phone: string, demo: boolean) => void;
  onToggleTest: (phone: string, test: boolean) => void;
  onToggleManual?: (phone: string, blocked: boolean) => void;
  onDelete: (phone: string) => void;
  onPassword?: (phone: string, newPassword: string) => void;
  onCharge?: (phone: string, charge: number | null) => void;
  onRefresh?: () => void;
}) {
  const [show, setShow] = useState<Record<string, boolean>>({});
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [pass, setPass] = useState<Record<string, string>>({});
  const [chg, setChg] = useState<Record<string, string>>({});
  const [query, setQuery] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [picked, setPicked] = useState("");

  const [perPage, setPerPage] = useState(50);
  const [colQuery, setColQuery] = useState("");
  const [today, setToday] = useState("");
  useEffect(() => { setToday(new Date().toISOString().slice(0, 10)); }, []);

  const q = activeQuery.trim().toLowerCase();
  const score = (u: Account) => {
    const fields = [u.uid ?? "", u.phone, u.nickname ?? "", u.wallet ?? ""].map((v) =>
      v.toLowerCase(),
    );
    if (fields.some((v) => v === q)) return 0;
    if (fields.some((v) => v.startsWith(q))) return 1;
    if (fields.some((v) => v.includes(q))) return 2;
    return -1;
  };
  const exactAccount = q
    ? users.filter((u) => u.phone.toLowerCase() === q || (u.uid ?? "").toLowerCase() === q)
    : [];
  const matched = q
    ? exactAccount.length > 0
      ? exactAccount
      : users
        .map((u) => ({ u, s: score(u) }))
        .filter((r) => r.s >= 0)
        .toSorted((a, b) => a.s - b.s)
        .map((r) => r.u)
    : users;
  // If a checked user exists, only that will be displayed on top, no other results।
  const pinned = picked ? matched.find((u) => u.phone === picked) : undefined;
  const filtered = pinned ? [pinned] : matched;


  const search = (
    <form
      className="mb-3 flex items-center gap-2 rounded-2xl bg-adm-red px-3 py-2.5"
      onSubmit={(event) => {
        event.preventDefault();
        setActiveQuery(query.trim());
        setPicked("");
      }}
    >
      <Search className="h-4 w-4 shrink-0 text-foreground/70" />
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search by UID / Phone / Nickname"
        aria-label="User Search"
        className="w-full bg-transparent text-[15px] text-foreground outline-none placeholder:text-foreground/50"
      />
      {query || activeQuery || picked ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            setQuery("");
            setActiveQuery("");
            setPicked("");
          }}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-foreground/70 active:scale-90"
        >
          <X className="h-4 w-4 text-foreground/70" />
        </button>
      ) : null}
      <button
        type="submit"
        aria-label="Tick to search"
        className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-adm-green text-adm-bg active:scale-90"
      >
        <Check className="h-5 w-5" strokeWidth={3.5} />
      </button>
    </form>
  );

  if (users.length === 0) {
    return (
      <p className="rounded-2xl bg-adm-red p-6 text-center text-[15px] text-foreground/75">
        No user accounts created yet
      </p>
    );
  }

  if (filtered.length === 0) {
    return (
      <>
        {search}
        <p className="rounded-2xl bg-adm-red p-6 text-center text-[15px] text-foreground/75">
          "{activeQuery}" No user found with
        </p>
      </>
    );
  }

  const total = users.length;
  const withBal = users.filter((u) => (u.balance ?? 0) > 0).length;
  const inactive = total - withBal;
  const demoCount = users.filter((u) => u.demo).length;
  const todayJoined = users.filter((u) => (u.joined ?? "").slice(0, 10) === today).length;
  const walletSum = users.reduce((s, u) => s + (u.balance ?? 0), 0);
  const pct = (n: number) => (total ? ((n / total) * 100).toFixed(1) : "0.0");
  const stats = [
    { label: "TOTAL USERS", value: String(total), sub: `Today: ${todayJoined}`, color: "var(--adm-blue)", w: 100, Icon: UserIcon },
    { label: "ACTIVE USERS", value: String(withBal), sub: `${pct(withBal)}% of total`, color: "var(--adm-green)", w: Number(pct(withBal)), Icon: UserCheck },
    { label: "INACTIVE USERS", value: String(inactive), sub: `${pct(inactive)}% of total`, color: "oklch(0.78 0.16 75)", w: Number(pct(inactive)), Icon: UserX },
    { label: "WALLET BALANCE", value: `৳${walletSum.toFixed(2)}`, sub: "All user balance", color: "oklch(0.72 0.14 220)", w: 100, Icon: WalletIcon },
    { label: "DEMO USERS", value: String(demoCount), sub: `${pct(demoCount)}% of total`, color: "var(--destructive)", w: Number(pct(demoCount)), Icon: BadgeCheck },
    { label: "TODAY'S GROWTH", value: `+${todayJoined}`, sub: "New registrations", color: "oklch(0.55 0.02 260)", w: 60, Icon: BarChart3 },
  ];
  const cq = colQuery.trim().toLowerCase();
  const rows = (cq
    ? matched.filter((u) =>
        [u.phone, u.uid, u.nickname, u.wallet ?? "", String(u.balance ?? 0)].some((v) =>
          (v ?? "").toLowerCase().includes(cq),
        ),
      )
    : matched
  ).slice(0, perPage);

  const exportCsv = () => {
    const rows = [["Mobile", "UID", "Wallet", "Balance", "Demo", "Test"]].concat(
      filtered.map((u) => [u.phone, u.uid ?? "", u.wallet ?? "", String(u.balance ?? 0), u.demo ? "1" : "0", u.test ? "1" : "0"]),
    );
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "users.csv";
    a.click();
  };

  return (
    <>
    <div className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
      {stats.map((s) => (
        <div
          key={s.label}
          className="relative overflow-hidden rounded-xl border border-adm-border bg-adm-red p-3 pl-4"
          style={{ borderLeft: `4px solid ${s.color}` }}
        >
          <div className="flex items-start justify-between gap-1">
            <p className="text-[11px] font-semibold tracking-wide text-foreground/60">{s.label}</p>
            <span
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full"
              style={{ background: `color-mix(in oklab, ${s.color} 18%, transparent)`, color: s.color }}
            >
              <s.Icon className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-1 truncate text-[22px] font-extrabold" style={{ color: s.color }}>{s.value}</p>
          <p className="text-[11px] text-foreground/60">{s.sub}</p>
          <div className="mt-2 h-1 w-full rounded-full bg-adm-red-dark">
            <div className="h-1 rounded-full" style={{ width: `${Math.max(2, s.w)}%`, background: s.color }} />
          </div>
        </div>
      ))}
    </div>

    <div className="mb-3 rounded-xl border border-adm-border bg-adm-red p-3">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <p className="flex items-center gap-2 text-[16px] font-bold">
        <UserIcon className="h-4 w-4" /> Users Management
        <span className="rounded-md bg-adm-blue px-2 py-0.5 text-[12px] text-white">{total} Users</span>
      </p>
      <div className="flex gap-2">
        {onRefresh ? (
          <button type="button" onClick={onRefresh} className="flex items-center gap-1 rounded-lg border border-adm-blue px-3 py-1.5 text-[13px] font-bold text-adm-blue active:scale-95">
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        ) : null}
        <button type="button" onClick={exportCsv} className="flex items-center gap-1 rounded-lg bg-adm-blue px-3 py-1.5 text-[13px] font-bold text-white active:scale-95">
          <Download className="h-3.5 w-3.5" /> Export
        </button>
      </div>
    </div>

    {search}

    <div className="mb-2 flex items-center justify-between gap-2 text-[13px]">
      <label className="flex items-center gap-1.5">
        Show
        <select
          value={perPage}
          onChange={(e) => setPerPage(Number(e.target.value))}
          className="rounded-md border border-adm-border bg-adm-red-dark px-2 py-1"
        >
          {[10, 25, 50, 100, 500].map((n) => (
            <option key={n} value={n}>{n}</option>
          ))}
        </select>
        entries
      </label>
      <input
        value={colQuery}
        onChange={(e) => setColQuery(e.target.value)}
        placeholder="Search all columns..."
        className="w-36 rounded-md border border-adm-border bg-adm-red-dark px-2 py-1 outline-none"
      />
    </div>

    <div className="overflow-x-auto rounded-lg border border-adm-border">
      <table className="w-full min-w-[560px] text-left text-[13px]">
        <thead className="bg-adm-red-dark text-[11px] uppercase text-foreground/70">
          <tr>
            <th className="px-3 py-2.5">Mobile</th>
            <th className="px-3 py-2.5">Nickname</th>
            <th className="px-3 py-2.5">User ID</th>
            <th className="px-3 py-2.5">Wallet</th>
            <th className="px-3 py-2.5">Joined</th>
            <th className="px-3 py-2.5">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((u) => (
            <tr
              key={u.phone}
              onClick={() => setPicked((p) => (p === u.phone ? "" : u.phone))}
              className={`cursor-pointer border-t border-adm-border ${picked === u.phone ? "bg-adm-red-dark" : ""}`}
            >
              <td className="px-3 py-2.5">{u.phone}</td>
              <td className="px-3 py-2.5">{u.nickname || "-"}</td>
              <td className="px-3 py-2.5">{u.uid}</td>
              <td className="px-3 py-2.5 font-bold">
                <span className="inline-flex items-center gap-1.5">
                  {(u.balance ?? 0).toFixed(2)}
                  <Pencil className="h-3.5 w-3.5 text-adm-blue" />
                </span>
              </td>
              <td className="px-3 py-2.5">{(u.joined ?? "").slice(0, 10) || "-"}</td>
              <td className="px-3 py-2.5 text-[11px] font-bold">
                {u.demo ? "DEMO" : u.test ? "TEST" : "USER"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    <p className="mt-2 text-[12px] text-foreground/60">Showing {rows.length} of {matched.length} entries — Clicking the row or ✏️ will open edit options।</p>
    </div>

    <ul className="space-y-3">
      {(pinned ? [pinned] : []).map((u) => {
        const amt = amounts[u.phone] ?? "";
        const delta = Number(amt) || 0;
        return (
          <li key={u.phone} className="rounded-2xl bg-adm-red p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={picked === u.phone}
                  aria-label={`Select ${u.phone}`}
                  onClick={() => setPicked((p) => (p === u.phone ? "" : u.phone))}
                  className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md border-2 active:scale-90 ${
                    picked === u.phone
                      ? "border-adm-green bg-adm-green text-adm-bg"
                      : "border-foreground/40 text-transparent"
                  }`}
                >
                  <Check className="h-4 w-4" strokeWidth={3} />
                </button>
                <div>
                <p className="text-[16px] font-bold">{u.phone}</p>
                <p className="text-[13px] text-foreground/80">UID: {u.uid}</p>
                <p className="flex items-center gap-2 text-[13px] text-foreground/80">
                  Password: {show[u.phone] ? u.password || "-" : "••••••"}
                  <button
                    type="button"
                    aria-label="show password"
                    onClick={() => setShow((s) => ({ ...s, [u.phone]: !s[u.phone] }))}
                  >
                    {show[u.phone] ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                  </button>
                </p>
                <p className="text-[13px] text-foreground/80">Wallet: {u.wallet || "-"}</p>
                <p className="mt-1 text-[17px] font-extrabold">
                  ৳ {(u.balance ?? 0).toFixed(2)}
                </p>
                </div>
              </div>
              <div className="flex flex-col items-end gap-2">
                <button
                  type="button"
                  onClick={() => onToggleDemo(u.phone, !u.demo)}
                  className={`rounded-full px-3 py-1 text-[12px] font-bold ${
                    u.demo ? "bg-adm-green text-adm-bg" : "bg-adm-red-dark text-foreground"
                  }`}
                >
                  {u.demo ? "DEMO ON" : "DEMO OFF"}
                </button>
                <button
                  type="button"
                  onClick={() => onToggleTest(u.phone, !u.test)}
                  className={`rounded-full px-3 py-1 text-[12px] font-bold ${
                    u.test ? "bg-adm-green text-adm-bg" : "bg-adm-red-dark text-foreground"
                  }`}
                >
                  {u.test ? "TEST ON" : "TEST OFF"}
                </button>
                {onToggleManual ? (
                  <button
                    type="button"
                    onClick={() => onToggleManual(u.phone, !u.manualBlocked)}
                    className={`rounded-full px-3 py-1 text-[12px] font-bold ${
                      u.manualBlocked
                        ? "bg-adm-green text-adm-bg"
                        : "bg-adm-red-dark text-foreground"
                    }`}
                  >
                    {u.manualBlocked ? "MANUAL DEP OFF" : "MANUAL DEP ON"}
                  </button>
                ) : null}
                <button
                  type="button"
                  aria-label="Delete"
                  onClick={() => onDelete(u.phone)}
                  className="text-foreground/80 active:scale-90"
                >
                  <Trash2 className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-2">
              <input
                value={amt}
                onChange={(e) =>
                  setAmounts((s) => ({ ...s, [u.phone]: e.target.value.replace(/[^\d]/g, "") }))
                }
                inputMode="numeric"
                placeholder="Amount"
                aria-label={`${u.phone} Balance Amount`}
                className={admInput}
              />
              <button
                type="button"
                aria-label="Add balance"
                onClick={() => delta > 0 && onBalance(u.phone, delta)}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-adm-green text-adm-bg active:scale-95"
              >
                <Plus className="h-5 w-5" strokeWidth={3} />
              </button>
              <button
                type="button"
                aria-label="Deduct balance"
                onClick={() => delta > 0 && onBalance(u.phone, -delta)}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-adm-bg text-foreground active:scale-95"
              >
                <Minus className="h-5 w-5" strokeWidth={3} />
              </button>
            </div>

            {onCharge ? (
              <div className="mt-2">
                <p className="mb-1 text-[13px] font-bold text-foreground/85">
                  Withdrawal Agent Cashout Charge{" "}
                  {u.cashoutCharge != null ? `(Current ৳${u.cashoutCharge})` : "(Auto)"}
                </p>
                <div className="flex items-center gap-2">
                  <input
                    value={chg[u.phone] ?? (u.cashoutCharge != null ? String(u.cashoutCharge) : "")}
                    onChange={(e) =>
                      setChg((s) => ({ ...s, [u.phone]: e.target.value.replace(/[^\d]/g, "") }))
                    }
                    inputMode="numeric"
                    placeholder="Charge amount"
                    aria-label={`${u.phone} Cashout Charge`}
                    className={admInput}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const v = (chg[u.phone] ?? "").trim();
                      const n = Number(v);
                      if (!v || !Number.isFinite(n) || n <= 0) return;
                      onCharge(u.phone, n);
                    }}
                    className="h-11 shrink-0 rounded-xl bg-adm-green px-4 text-[14px] font-bold text-adm-bg active:scale-95"
                  >
                    Set
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setChg((s) => ({ ...s, [u.phone]: "" }));
                      onCharge(u.phone, null);
                    }}
                    className="h-11 shrink-0 rounded-xl bg-adm-bg px-3 text-[13px] font-bold text-foreground active:scale-95"
                  >
                    Auto
                  </button>
                </div>
              </div>
            ) : null}

            {onPassword ? (
              <div className="mt-2 flex items-center gap-2">
                <input
                  value={pass[u.phone] ?? ""}
                  onChange={(e) => setPass((s) => ({ ...s, [u.phone]: e.target.value }))}
                  placeholder="New password"
                  aria-label={`${u.phone} New Password`}
                  className={admInput}
                />
                <button
                  type="button"
                  onClick={() => {
                    const v = (pass[u.phone] ?? "").trim();
                    if (!v) return;
                    onPassword(u.phone, v);
                    setPass((s) => ({ ...s, [u.phone]: "" }));
                  }}
                  className="h-11 shrink-0 rounded-xl bg-adm-blue px-4 text-[14px] font-bold text-adm-bg active:scale-95"
                >
                  Save
                </button>
              </div>
            ) : null}
          </li>
        );
      })}

    </ul>
    </>
  );
}
