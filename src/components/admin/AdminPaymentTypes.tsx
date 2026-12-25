import { useEffect, useState } from "react";
import { toast } from "@/lib/i18n/toast";
import { Pencil, RotateCcw, Trash2 } from "lucide-react";
import bkashLogo from "@/assets/v81-restored-bkash-logo.png.asset.json";
import nagadLogo from "@/assets/v81-restored-nagad-logo.png.asset.json";
import smBkash from "@/assets/v81-restored-send-money-bkash.png.asset.json";
import smNagad from "@/assets/v81-restored-send-money-nagad.png.asset.json";
import { adminPass } from "@/lib/admin-data";
import { listPaymentTypesAdmin, savePaymentTypeAdmin, type PaymentType } from "@/lib/payment-types.functions";
import { AdminCard } from "./AdminShell";
import { Button } from "@/components/ui/button";

const USDT = "https://images.3332395.com/mcs-images/bank_type/USDT/786_CN_1.png";
export const DEFAULT_ICONS: Record<string, string> = {
  nagad: nagadLogo.url,
  bkash: bkashLogo.url,
  "sm-nagad": smNagad.url,
  "sm-bkash": smBkash.url,
  usdt: USDT,
  bep20: USDT,
  jazzcash: "https://ossimg.yaywinpay.com/YAYWIN/payNameIcon/payNameIcon_20250901230417jrcm.png",
  easypaisa: "https://ossimg.yaywinpay.com/YAYWIN/payNameIcon/payNameIcon_202509012304262tyr.png",
};

const inputCls = "mt-1 w-full rounded-lg border border-adm-border bg-adm-bg px-2.5 py-2 text-[13px] outline-none";
const cur = (n: number) => `৳${n.toFixed(2)}`;

export function AdminPaymentTypes() {
  const [rows, setRows] = useState<PaymentType[] | null>(null);
  const [edit, setEdit] = useState<PaymentType | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  const load = () => {
    setLoadFailed(false);
    return listPaymentTypesAdmin({ data: { password: adminPass() } })
      .then(setRows)
      .catch(() => { setLoadFailed(true); toast.error("Failed to load — please log in again"); });
  };
  useEffect(() => { void load(); }, []);

  const save = async (r: PaymentType) => {
    try {
      setRows(await savePaymentTypeAdmin({ data: { password: adminPass(), ...r } }));
      toast.success("has been saved");
      return true;
    } catch {
      toast.error("Not saved");
      return false;
    }
  };

  

  return (
    <AdminCard title="◉ Payment Types List">
      {loadFailed ? <div><p>Settings failed to load</p><Button onClick={load}>Try Again</Button></div> : !rows ? (
        <p>Loading...</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-adm-border">
          <table className="w-full min-w-[900px] text-left text-[13px]">
            <thead className="bg-foreground text-[11px] font-bold uppercase text-background">
              <tr>
                {["#", "Pay ID", "Payment Name", "Icons", "System Name", "Min/Max Price", "Recharge Rifts", "Sort", "Status", "Actions"].map((h) => (
                  <th key={h} className="px-3 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const icon = r.icon_url || DEFAULT_ICONS[r.code] || "";
                const icon2 = r.icon_url2 || icon;
                return (
                  <tr key={r.code} className={`border-t border-adm-border ${r.deleted ? "opacity-50" : ""}`}>
                    <td className="px-3 py-3">{i + 1}</td>
                    <td className="px-3 py-3 font-bold">{r.pay_id}</td>
                    <td className="px-3 py-3"><p className="font-bold">{r.name}</p><p className="text-[11px] opacity-60">{r.name}</p></td>
                    <td className="px-3 py-3">
                      <div className="flex gap-2">
                        {icon && <img src={icon} alt="" className="h-8 w-10 object-contain" />}
                        {icon2 && <img src={icon2} alt="" className="h-8 w-10 object-contain" />}
                      </div>
                    </td>
                    <td className="px-3 py-3">{r.system_name}</td>
                    <td className="px-3 py-3 text-[11px]"><p>Min: {cur(r.min_price)}</p><p>Max: {cur(r.max_price)}</p></td>
                    <td className="px-3 py-3">{r.rifts}%</td>
                    <td className="px-3 py-3">{r.sort}</td>
                    <td className="px-3 py-3">
                      {r.deleted ? (
                        <span className="rounded-full bg-muted px-3 py-1 text-[11px] font-bold">Deleted</span>
                      ) : (
                        <button
                          onClick={() => save({ ...r, active: !r.active })}
                          className={`rounded-full px-4 py-1 text-[11px] font-bold text-background ${r.active ? "bg-adm-green" : "bg-destructive"}`}
                        >
                          {r.active ? "Active" : "Disabled"}
                        </button>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex gap-1.5">
                        <button aria-label="Edit" onClick={() => setEdit({ ...r })} className="grid h-7 w-7 place-items-center rounded bg-adm-amber text-background"><Pencil className="h-3.5 w-3.5" /></button>
                        {r.deleted ? (
                          <button aria-label="Restore" onClick={() => save({ ...r, deleted: false })} className="grid h-7 w-7 place-items-center rounded bg-adm-green text-background"><RotateCcw className="h-3.5 w-3.5" /></button>
                        ) : (
                          <button aria-label="Delete" onClick={() => { if (confirm(`${r.name} Delete?`)) void save({ ...r, deleted: true }); }} className="grid h-7 w-7 place-items-center rounded bg-destructive text-background"><Trash2 className="h-3.5 w-3.5" /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-2 text-[12px] opacity-70">Disabled or Deleted payments will not be shown on the deposit page. Smaller Sort values will appear first. Min/Max 0 means no limit.</p>

      {edit && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-foreground/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-adm-red p-4">
            <h3 className="text-[15px] font-bold">Edit — {edit.name}</h3>
            <div className="mt-3 grid grid-cols-2 gap-2 text-[12px] font-bold">
              <label>Pay ID<input className={inputCls} value={edit.pay_id} onChange={(e) => setEdit({ ...edit, pay_id: Math.floor(num(e.target.value)) })} /></label>
              <label>Sort<input className={inputCls} value={edit.sort} onChange={(e) => setEdit({ ...edit, sort: Math.floor(num(e.target.value)) })} /></label>
              <label>Payment Name<input className={inputCls} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></label>
              <label>System Name<input className={inputCls} value={edit.system_name} onChange={(e) => setEdit({ ...edit, system_name: e.target.value })} /></label>
              <label>Min Price<input className={inputCls} value={edit.min_price} onChange={(e) => setEdit({ ...edit, min_price: num(e.target.value) })} /></label>
              <label>Max Price<input className={inputCls} value={edit.max_price} onChange={(e) => setEdit({ ...edit, max_price: num(e.target.value) })} /></label>
              <label>Recharge Rifts %<input className={inputCls} value={edit.rifts} onChange={(e) => setEdit({ ...edit, rifts: num(e.target.value) })} /></label>
              <label className="flex items-end gap-2 pb-2"><input type="checkbox" checked={edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} className="h-5 w-5" />Active</label>
              <label className="col-span-2">Icon URL<input className={inputCls} value={edit.icon_url} placeholder="Default icon if left blank" onChange={(e) => setEdit({ ...edit, icon_url: e.target.value })} /></label>
              <label className="col-span-2">Icon URL 2<input className={inputCls} value={edit.icon_url2} placeholder="First icon if left blank" onChange={(e) => setEdit({ ...edit, icon_url2: e.target.value })} /></label>
            </div>
            <div className="mt-4 flex gap-2">
              <button onClick={async () => { if (await save(edit)) setEdit(null); }} className="flex-1 rounded-xl bg-adm-green py-2.5 font-bold text-background">Save</button>
              <button onClick={() => setEdit(null)} className="rounded-xl bg-adm-bg px-5 py-2.5 font-bold">canceled</button>
            </div>
          </div>
        </div>
      )}
    </AdminCard>
  );
}

const num = (v: string) => Number(v.replace(/[^\d.]/g, "")) || 0;
