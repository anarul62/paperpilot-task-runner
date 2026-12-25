import { useEffect, useState } from "react";
import { toast } from "@/lib/i18n/toast";
import { Eye, EyeOff } from "lucide-react";
import { adminPass } from "@/lib/admin-data";
import { getPkGatewaysAdmin, savePkGatewaysAdmin, type PkGateways } from "@/lib/pk-gateways.functions";
import { AdminCard } from "./AdminShell";
import { Button } from "@/components/ui/button";

const inputCls = "mt-1 h-10 w-full rounded-lg border border-adm-border bg-adm-bg px-3 pr-10 text-[13px] font-medium outline-none focus:border-adm-green";
const MODES = [
  { v: "manual", l: "Manual (Number + TrxID)" },
  { v: "boompay", l: "BoomPay" },
  { v: "starpago", l: "StarPago" },
  { v: "karopay", l: "KaroPay" },
] as const;

function Field({ label, value, onChange, secret }: { label: string; value: string; onChange: (v: string) => void; secret?: boolean }) {
  const [show, setShow] = useState(false);
  return (
    <label className="mt-2 block text-[12px] font-bold opacity-90">
      {label}
      <div className="relative">
        <input type={secret && !show ? "password" : "text"} value={value} onChange={(e) => onChange(e.target.value)} className={inputCls} />
        {secret && (
          <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide" : "Show"} className="absolute right-1 top-1/2 mt-0.5 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-md hover:bg-adm-border/40">
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
      </div>
    </label>
  );
}

export function AdminPkGateways() {
  const [cfg, setCfg] = useState<PkGateways | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [editor, setEditor] = useState<"boompay" | "starpago" | "karopay">("boompay");
  const origin = typeof window === "undefined" ? "" : window.location.origin;

  const load = () => {
    setLoadFailed(false);
    getPkGatewaysAdmin({ data: { password: adminPass() } }).then(setCfg).catch(() => {
      setLoadFailed(true);
      toast.error("Failed to load — please log in again");
    });
  };
  useEffect(load, []);
  if (loadFailed) return <AdminCard title="JazzCash / Easypaisa Gateway"><p>Settings failed to load</p><Button onClick={load}>Try Again</Button></AdminCard>;
  if (!cfg) return <AdminCard title="JazzCash / Easypaisa Gateway"><p>Loading...</p></AdminCard>;

  const set = <G extends keyof PkGateways>(g: G, k: keyof PkGateways[G], v: string) =>
    setCfg({ ...cfg, [g]: { ...cfg[g], [k]: v } });

  const save = async () => {
    setBusy(true);
    try {
      setCfg(await savePkGatewaysAdmin({ data: { password: adminPass(), cfg } }));
      toast.success("has been saved");
    } catch {
      toast.error("Not saved");
    } finally { setBusy(false); }
  };

  return (
    <AdminCard title="JazzCash / Easypaisa Gateway">
      <div className="grid grid-cols-2 gap-2">
        {(["jazzcash", "easypaisa"] as const).map((m) => (
          <label key={m} className="block text-[13px] font-bold">
            {m === "jazzcash" ? "JazzCash" : "Easypaisa"} Which method
            <select value={cfg[m].mode} onChange={(e) => setCfg({ ...cfg, [m]: { mode: parseMigrationValue0(e.target.value) } })} className={inputCls}>
              {MODES.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
            </select>
          </label>
        ))}
      </div>
      <p className="mt-1 text-[12px] opacity-70">The above JazzCash/Easypaisa box must be set to Active.</p>

      <div className="mt-4 grid grid-cols-3 gap-2">{(["boompay", "starpago", "karopay"] as const).map(p => <Button key={p} variant="ghost" onClick={() => setEditor(p)} className={editor === p ? "bg-adm-green text-adm-bg" : "bg-adm-bg"}>{p === "boompay" ? "BoomPay" : p === "starpago" ? "StarPago" : "KaroPay"}</Button>)}</div>
      {editor === "boompay" && <div className="mt-4 rounded-lg border border-adm-border p-3"><h3 className="border-l-4 border-adm-green pl-2 text-[14px] font-bold">BoomPay</h3>
      <div className="mt-1 grid grid-cols-2 gap-2">
        <Field label="Merchant ID" value={cfg.boompay.mchId} onChange={(v) => set("boompay", "mchId", v)} />
        <Field label="API Key" secret value={cfg.boompay.apiKey} onChange={(v) => set("boompay", "apiKey", v)} />
        <Field label="Easypaisa channel" value={cfg.boompay.chEasypaisa} onChange={(v) => set("boompay", "chEasypaisa", v)} />
        <Field label="JazzCash channel" value={cfg.boompay.chJazzcash} onChange={(v) => set("boompay", "chJazzcash", v)} />
      </div>
      <Field label="API URL" value={cfg.boompay.apiUrl} onChange={(v) => set("boompay", "apiUrl", v)} />
      <p className="mt-1 text-[11px] text-destructive">BoomPay-’s confirmation has no security signature, so funds will not be added automatically — in the order "BoomPay says paid" if seen, approve from Deposit Apply।</p></div>}

      {editor === "starpago" && <div className="mt-4 rounded-lg border border-adm-border p-3"><h3 className="border-l-4 border-adm-green pl-2 text-[14px] font-bold">StarPago</h3>
      <div className="mt-1 grid grid-cols-2 gap-2">
        <Field label="App ID" value={cfg.starpago.appId} onChange={(v) => set("starpago", "appId", v)} />
        <Field label="App Secret" secret value={cfg.starpago.appSecret} onChange={(v) => set("starpago", "appSecret", v)} />
      </div>
      <Field label="API Base URL" value={cfg.starpago.apiUrl} onChange={(v) => set("starpago", "apiUrl", v)} /></div>}

      {editor === "karopay" && <div className="mt-4 rounded-lg border border-adm-border p-3"><h3 className="border-l-4 border-adm-green pl-2 text-[14px] font-bold">KaroPay</h3>
      <div className="mt-1 grid grid-cols-2 gap-2">
        <Field label="App ID" value={cfg.karopay.appId} onChange={(v) => set("karopay", "appId", v)} />
        <Field label="Sign Key" secret value={cfg.karopay.signKey} onChange={(v) => set("karopay", "signKey", v)} />
      </div>
      <Field label="API URL" value={cfg.karopay.apiUrl} onChange={(v) => set("karopay", "apiUrl", v)} /></div>}

      <div className="mt-4 rounded-xl border border-dashed border-adm-border bg-adm-bg p-3 text-[12px]">
        <p className="font-bold">Callback / Notify URL (enter in gateway panel):</p>
        {(["boompay", "starpago", "karopay"] as const).map((p) => (
          <p key={p} className="mt-1 break-all">{p}: {origin}/api/public/pkpay/{p}</p>
        ))}
      </div>

      <button onClick={save} disabled={busy} className="mt-4 h-11 w-full rounded-xl bg-adm-green font-bold tracking-wide text-background shadow-md transition active:scale-[0.98] hover:brightness-110 disabled:opacity-60">{busy ? "Saving..." : "SAVE"}</button>
    </AdminCard>
  );
}

function parseMigrationValue0(input: unknown): PkGateways["jazzcash"]["mode"] {
  
  if (!migrationScoped0(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationScoped0(value: unknown): value is PkGateways["jazzcash"]["mode"] { return (value === "manual" || value === "boompay" || value === "starpago" || value === "karopay"); }
