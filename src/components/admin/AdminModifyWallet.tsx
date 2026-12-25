import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { toast } from "@/lib/i18n/toast";
import { adminPass } from "@/lib/admin-data";
import { listWallets, saveWallet, type WalletKind, type WalletRow } from "@/lib/wallets.functions";

const LABEL: Record<WalletKind, string> = {
  bank: "Bank Account",
  usdt: "USDT Address",
  ewallet: "E-Wallet Number",
  upi: "UPI ID",
};

/** Per-method wallets saved by players, grouped by admin page. */
const METHODS: Partial<Record<WalletKind, { id: string; label: string }[]>> = {
  ewallet: [
    { id: "bkash", label: "bKash" },
    { id: "nagad", label: "Nagad" },
    { id: "easypaisa", label: "Easypaisa" },
    { id: "jazzcash", label: "JazzCash" },
  ],
  usdt: [
    { id: "trc20", label: "USDT-TRC20" },
    { id: "bep20", label: "USDT-BEP20" },
  ],
};

type Line = {
  key: string;
  row: WalletRow;
  method?: string;
  walletName: string;
  holder: string;
  number: string;
};

export function AdminModifyWallet({ kind, title }: { kind: WalletKind; title: string }) {
  const [rows, setRows] = useState<WalletRow[] | null>(null);
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<Record<string, { name: string; number: string }>>({});

  const load = () =>
    listWallets({ data: { password: adminPass() } })
      .then(setRows)
      .catch(() => {
        setRows([]);
        toast.error("Failed to load — please log in again");
      });
  useEffect(() => {
    void load();
  }, []);

  const lines = useMemo<Line[]>(() => {
    const methods = METHODS[kind];
    const out: Line[] = [];
    for (const r of rows ?? []) {
      const w = r.wallets as Record<string, string | undefined>;
      let added = false;
      for (const m of methods ?? []) {
        const num = w[`m_${m.id}`] ?? "";
        if (!num) continue;
        added = true;
        out.push({ key: `${r.phone}:${m.id}`, row: r, method: m.id, walletName: m.label, holder: w[`m_${m.id}_name`] ?? "", number: num });
      }
      if (!added)
        out.push({ key: `${r.phone}:`, row: r, walletName: methods ? "—" : LABEL[kind], holder: "", number: r.wallets[kind] ?? "" });
    }
    return out;
  }, [rows, kind]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return lines
      .filter((l) => !s || [l.row.uid, l.row.phone, l.row.nickname, l.walletName, l.holder, l.number].join(" ").toLowerCase().includes(s))
      .slice(0, 300);
  }, [lines, q]);

  const [open, setOpen] = useState<string | null>(null);
  const groups = useMemo(() => {
    const m = new Map<string, Line[]>();
    for (const l of shown) m.set(l.row.phone, [...(m.get(l.row.phone) ?? []), l]);
    return [...m].map(([phone, ls]) => ({ phone, lines: ls })).slice(0, 100);
  }, [shown]);
  const openGroup = open
    ? { phone: open, lines: lines.filter((l) => l.row.phone === open) }
    : null;

  const save = async (l: Line) => {
    const e = edit[l.key];
    if (!e) return;
    try {
      await saveWallet({
        data: {
          password: adminPass(),
          phone: l.row.phone,
          kind,
          value: e.number,
          ...(l.method ? { method: l.method, name: e.name } : {}),
        },
      });
      setRows((p) =>
        (p ?? []).map((x) =>
          x.phone !== l.row.phone
            ? x
            : {
                ...x,
                wallets: l.method
                  ? { ...x.wallets, [`m_${l.method}`]: e.number, [`m_${l.method}_name`]: e.name }
                  : { ...x.wallets, [kind]: e.number },
              },
        ),
      );
      setEdit((p) => {
        const n = { ...p };
        delete n[l.key];
        return n;
      });
      toast.success("has been saved");
    } catch {
      toast.error("Not saved");
    }
  };

  const remove = async (l: Line) => {
    if (!window.confirm(`Delete ${l.walletName} wallet?`)) return;
    try {
      await saveWallet({
        data: {
          password: adminPass(),
          phone: l.row.phone,
          kind,
          value: "",
          ...(l.method ? { method: l.method, name: "" } : {}),
        },
      });
      setRows((p) =>
        (p ?? []).map((x) =>
          x.phone !== l.row.phone
            ? x
            : {
                ...x,
                wallets: l.method
                  ? { ...x.wallets, [`m_${l.method}`]: "", [`m_${l.method}_name`]: "" }
                  : { ...x.wallets, [kind]: "" },
              },
        ),
      );
      toast.success("Deleted");
    } catch {
      toast.error("Delete failed");
    }
  };

  const cancel = (k: string) =>
    setEdit((p) => {
      const n = { ...p };
      delete n[k];
      return n;
    });

  return (
    <section className="rounded-2xl border border-adm-border bg-adm-panel p-4 text-adm-ink sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[22px] font-semibold">{title}</h2>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-adm-ink/40" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search User"
            className="h-10 w-56 rounded-lg border pl-9 pr-3 text-[14px] outline-none"
          />
        </div>
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse">
          <thead className="bg-adm-red-dark">
            <tr className="text-left text-[12px] font-bold uppercase text-adm-ink/70">
              <th className="px-4 py-3">User ID</th>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">Wallet Name</th>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">{kind === "usdt" ? "Address" : "Number"}</th>
              <th className="px-4 py-3">Info</th>
            </tr>
          </thead>
          <tbody>
            {rows === null ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center">Loading...</td></tr>
            ) : groups.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-adm-ink/60">No users found</td></tr>
            ) : (
              groups.map((g) => {
                const f = g.lines[0]!;
                return (
                  <tr key={g.phone} className="border-t border-adm-border text-[14px]">
                    <td className="px-4 py-3">{f.row.uid || "—"}</td>
                    <td className="px-4 py-3">{f.row.phone}</td>
                    <td className="px-4 py-3 font-semibold">
                      {f.walletName}
                      {g.lines.length > 1 && (
                        <span className="ml-2 rounded-full bg-adm-blue px-2 py-0.5 text-[11px]">+{g.lines.length - 1}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">{f.holder || "—"}</td>
                    <td className="px-4 py-3 break-all">{f.number || "—"}</td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => setOpen(g.phone)}
                        aria-label="All wallets"
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-adm-blue font-serif text-[17px] font-bold italic"
                      >
                        i
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      {openGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-adm-bg/80 p-4" role="button" tabIndex={0} aria-label="Close dialog" onClick={(event) => { if (event.target === event.currentTarget) { setOpen(null); } }} onKeyDown={(event) => { if (event.key === "Escape") { setOpen(null); } }}>
          <div
            className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-adm-border bg-adm-panel p-5 text-adm-ink"

          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[18px] font-semibold">All Wallets</h3>
                <p className="text-[13px] text-adm-ink/60">
                  UID {openGroup.lines[0]!.row.uid || "—"} · {openGroup.phone}
                </p>
              </div>
              <button onClick={() => setOpen(null)} className="h-9 rounded-lg bg-adm-red-dark px-3 font-bold">Close</button>
            </div>
            <div className="mt-4 space-y-3">
              {openGroup.lines.map((l) => {
                const e = edit[l.key];
                return (
                  <div key={l.key} className="rounded-xl border border-adm-border p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold">{l.walletName}</span>
                      {e ? (
                        <div className="flex gap-2">
                          <button onClick={() => save(l)} className="h-8 rounded-lg bg-adm-blue px-3 text-[13px] font-bold">Save</button>
                          <button onClick={() => cancel(l.key)} className="h-8 rounded-lg bg-adm-red-dark px-3 text-[13px] font-bold">Cancel</button>
                        </div>
                      ) : (
                        <div className="flex gap-2">
                          <button
                            onClick={() => setEdit((p) => ({ ...p, [l.key]: { name: l.holder, number: l.number } }))}
                            className="h-8 rounded-lg bg-adm-blue px-3 text-[13px] font-bold"
                          >
                            Edit
                          </button>
                          {l.number ? (
                            <button
                              onClick={() => remove(l)}
                              className="h-8 rounded-lg bg-adm-red-dark px-3 text-[13px] font-bold"
                            >
                              Delete
                            </button>
                          ) : null}
                        </div>
                      )}
                    </div>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2 text-[14px]">
                      <label className="block">
                        <span className="text-[12px] text-adm-ink/60">Name</span>
                        {e && l.method ? (
                          <input
                            value={e.name}
                            onChange={(ev) => setEdit((p) => ({ ...p, [l.key]: { ...e, name: ev.target.value } }))}
                            className="h-9 w-full rounded-lg border px-2 outline-none"
                          />
                        ) : (
                          <div>{l.holder || "—"}</div>
                        )}
                      </label>
                      <label className="block">
                        <span className="text-[12px] text-adm-ink/60">{kind === "usdt" ? "Address" : "Number"}</span>
                        {e ? (
                          <input
                            value={e.number}
                            onChange={(ev) => setEdit((p) => ({ ...p, [l.key]: { ...e, number: ev.target.value } }))}
                            className="h-9 w-full rounded-lg border px-2 outline-none"
                          />
                        ) : (
                          <div className="break-all">{l.number || "—"}</div>
                        )}
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
