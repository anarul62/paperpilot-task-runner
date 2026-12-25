import { useCallback, useEffect, useState } from "react";
import { toast } from "@/lib/i18n/toast";
import { RefreshCw } from "lucide-react";
import { AdminCard, admBtn } from "@/components/admin/AdminShell";
import { adminPass } from "@/lib/admin-data";
import { clearSendMoneyLogs, listSendMoneyLogs } from "@/lib/send-money-log.functions";

type Row = {
  id: string;
  session_id: string;
  method: string;
  amount: number;
  wallet: string;
  phone: string;
  client_uid: string;
  opened_at: string;
  expired_at: string | null;
  submitted_at: string | null;
  trx_id: string;
};

const fmt = (iso: string | null) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  
  let h = d.getHours();
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(h)}:${p(d.getMinutes())}:${p(d.getSeconds())} ${ampm}`;
};

export function AdminSendMoneyLogs() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listSendMoneyLogs({ data: { password: adminPass(), limit: 200 } });
      setRows(res.rows);
    } catch {
      toast.error("Logs failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const id = setInterval(() => void load(), 10000);
    return () => clearInterval(id);
  }, [load]);

  const total = rows.length;
  const bkash = rows.filter((r) => r.method === "bkash").length;
  const nagad = rows.filter((r) => r.method === "nagad").length;
  const expiredCount = rows.filter((r) => r.expired_at).length;
  const submitted = rows.filter((r) => r.submitted_at).length;

  return (
    <AdminCard title="Send Money Page Log">
      <div className="mb-3 grid grid-cols-2 gap-2 text-[13px] sm:grid-cols-5">
        {[
          ["Total Open", total],
          ["bKash", bkash],
          ["Nagad", nagad],
          ["Expired", expiredCount],
          ["Submit TrxID", submitted],
        ].map(([label, value]) => (
          <div
            key={String(label)}
            className="rounded-xl border border-adm-border bg-background/40 px-3 py-2"
          >
            <p className="text-foreground/70">{label}</p>
            <p className="text-[17px] font-bold">{value}</p>
          </div>
        ))}
      </div>

      <div className="mb-3 flex gap-2">
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className={`${admBtn} flex items-center justify-center gap-1.5 disabled:opacity-60`}
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
        <button
          type="button"
          onClick={async () => {
            try {
              await clearSendMoneyLogs({ data: { password: adminPass() } });
              toast.success("Logs cleared");
              void load();
            } catch {
              toast.error("Could not delete");
            }
          }}
          className={`${admBtn} bg-red-600`}
        >
          Clear Log
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-[12.5px]">
          <thead className="text-foreground/70">
            <tr>
              <th className="py-2 pr-3">Method</th>
              <th className="py-2 pr-3">Amount</th>
              <th className="py-2 pr-3">Wallet</th>
              <th className="py-2 pr-3">Client ID</th>
              <th className="py-2 pr-3">Opening time</th>
              <th className="py-2 pr-3">Expired</th>
              <th className="py-2 pr-3">Submit TrxID</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-adm-border align-top">
                <td className="py-2 pr-3 font-bold uppercase">{r.method}</td>
                <td className="py-2 pr-3">৳{r.amount.toLocaleString("en-US")}</td>
                <td className="py-2 pr-3">{r.wallet || "—"}</td>
                <td className="py-2 pr-3">{r.client_uid || r.phone || "—"}</td>
                <td className="py-2 pr-3">{fmt(r.opened_at)}</td>
                <td className="py-2 pr-3 text-red-500">{fmt(r.expired_at)}</td>
                <td className="py-2 pr-3">
                  {r.submitted_at ? `${fmt(r.submitted_at)} · ${r.trx_id || "—"}` : "—"}
                </td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-6 text-center text-foreground/60">
                  No logs
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </AdminCard>
  );
}

const p = (n: number) => String(n).padStart(2, "0");
