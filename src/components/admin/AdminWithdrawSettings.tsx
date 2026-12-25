import { useEffect, useState } from "react";
import { toast } from "@/lib/i18n/toast";
import { adminPass } from "@/lib/admin-data";
import { getWithdrawMethods, saveWithdrawMethods, type WithdrawMethodKey, type WithdrawMethods } from "@/lib/withdraw-methods.functions";
import { AdminCard } from "./AdminShell";

const ROWS: { key: WithdrawMethodKey; label: string; group: string }[] = [
  { key: "nagad", label: "Nagad", group: "Withdraw E-Wallet" },
  { key: "bkash", label: "bKash", group: "Withdraw E-Wallet" },
  { key: "easypaisa", label: "Easypaisa", group: "Withdraw E-Wallet" },
  { key: "jazzcash", label: "JazzCash", group: "Withdraw E-Wallet" },
  { key: "trc20", label: "USDT-TRC20", group: "Withdraw USDT" },
  { key: "bep20", label: "USDT-BEP20", group: "Withdraw USDT" },
];

export function AdminWithdrawSettings() {
  const [m, setM] = useState<WithdrawMethods | null>(null);
  const [busy, setBusy] = useState<string>("");

  useEffect(() => {
    void getWithdrawMethods().then(setM).catch(() => toast.error("Could not load"));
  }, []);

  const toggle = async (k: WithdrawMethodKey) => {
    if (!m) return;
    const next = { ...m, [k]: !m[k] };
    setBusy(k);
    try {
      setM(await saveWithdrawMethods({ data: { password: adminPass(), methods: next } }));
      toast.success("has been saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Not saved");
    } finally {
      setBusy("");
    }
  };

  return (
    <AdminCard title="Withdrawal Settings">
      {!m ? (
        <p className="text-[14px] text-adm-muted">Loading…</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[14px]">
            <thead>
              <tr className="border-b border-adm-border text-adm-muted">
                <th className="py-2 pr-3">#</th>
                <th className="py-2 pr-3">Method</th>
                <th className="py-2 pr-3">Request goes to</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map((r, i) => (
                <tr key={r.key} className="border-b border-adm-border/60">
                  <td className="py-2.5 pr-3">{i + 1}</td>
                  <td className="py-2.5 pr-3 font-semibold">{r.label}</td>
                  <td className="py-2.5 pr-3 text-adm-muted">{r.group}</td>
                  <td className="py-2.5">
                    <button
                      type="button"
                      disabled={busy === r.key}
                      onClick={() => void toggle(r.key)}
                      className={`rounded-lg px-4 py-1.5 text-[13px] font-bold text-white active:scale-95 disabled:opacity-60 ${
                        m[r.key] ? "bg-emerald-600" : "bg-red-600"
                      }`}
                    >
                      {m[r.key] ? "Active" : "Disabled"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminCard>
  );
}
