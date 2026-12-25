import { useEffect, useState } from "react";
import { Settings2, Save, Plus, Trash2, ArrowLeft } from "lucide-react";
import { toast } from "@/lib/i18n/toast";
import { Button } from "@/components/ui/button";
import { adminPass } from "@/lib/admin-data";
import { getDepositConfig, saveDepositConfig } from "@/lib/deposit-config.functions";
import { BD_PROVIDERS, PK_PROVIDERS, depositConfigSchema, type DepositConfig, type DepositMethod } from "@/lib/deposit-config";
import { AdminPayment } from "./AdminPayment";
import { AdminPaymentTypes } from "./AdminPaymentTypes";
import { AdminPkGateways } from "./AdminPkGateways";
import { AdminUsdt } from "./AdminUsdt";
import { AdminGatewayDeveloper } from "./AdminGatewayDeveloper";
import { AdminDepositBonus } from "./AdminDepositBonus";

const names: Record<DepositMethod, string> = { bkash: "bKash", nagad: "Nagad", jazzcash: "JazzCash", easypaisa: "Easypaisa", "sm-bkash": "Send Money bKash", "sm-nagad": "Send Money Nagad", usdt: "USDT TRC20", bep20: "USDT BEP20" };
const providerNames: Record<string, string> = { default: "Default", lgpay: "LG Pay", astropay: "AstroPay", gopay: "Go Pay", boompay: "BoomPay", starpago: "StarPago", karopay: "KaroPay" };
const inputClass = "w-full min-w-0 rounded-md border border-adm-border bg-adm-bg px-3 py-2 text-sm";
type View = "overview" | "bd" | "pk" | "crypto" | "types" | "channels" | "developer" | "bonus";

export function AdminDepositSettings() {
  const [view, setView] = useState<View>("overview");
  const [config, setConfig] = useState<DepositConfig | null>(null);
  const [savedConfig, setSavedConfig] = useState<DepositConfig | null>(null);
  const [method, setMethod] = useState<DepositMethod>("bkash");
  const [amountText, setAmountText] = useState("");
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const load = (next: DepositMethod = "bkash") => {
    setLoadFailed(false);
    getDepositConfig().then(c => { setConfig(c); setSavedConfig(c); setAmountText(c[next].amounts.join(", ")); }).catch(() => { setLoadFailed(true); toast.error("Settings failed to load"); });
  };
  useEffect(() => { load(); }, []);
  const changeMethod = (next: DepositMethod) => {
    if (!config) return;
    if (dirty && !window.confirm("Discard unsaved changes?")) return;
    const source = savedConfig ?? config;
    setConfig(source); setMethod(next); setAmountText(source[next].amounts.join(", ")); setDirty(false);
  };
  const save = async () => {
    if (!config) return;
    setBusy(true);
    try {
      const parts = amountText.split(/[,\s]+/).filter(Boolean);
      const next = { ...config, [method]: { ...config[method], amounts: parts.map(Number) } };
      const checked = depositConfigSchema.parse(next);
      const saved = await saveDepositConfig({ data: { password: adminPass(), config: checked } });
      setConfig(saved); setSavedConfig(saved);
      setDirty(false); toast.success("has been saved");
    } catch { toast.error("Check amounts and channels — not saved"); }
    finally { setBusy(false); }
  };
  const updateChannels = (channels: DepositConfig[DepositMethod]["channels"]) => {
    if (!config) return;
    setConfig({ ...config, [method]: { ...config[method], channels } }); setDirty(true);
  };
  const items: { view: View; title: string; subtitle: string }[] = [
    { view: "bd", title: "Bangladesh Settings", subtitle: "bKash · Nagad · LG Pay · AstroPay · Go Pay" },
    { view: "pk", title: "Pakistan Settings", subtitle: "JazzCash · Easypaisa · BoomPay · StarPago · KaroPay" },
    { view: "channels", title: "Channel & Amount", subtitle: "Payment channels · Deposit Amounts" },
    { view: "bonus", title: "Deposit Bonus", subtitle: "Promotion · Percentage / Fixed · Minimum · Cap · Turnover" },
    { view: "crypto", title: "USDT / Manual Wallet", subtitle: "TRC20 · BEP20 · JazzCash · Easypaisa" },
    { view: "types", title: "Payment Types", subtitle: "Active · Min / Max · Sort · Icons" },
    { view: "developer", title: "Developer Options", subtitle: "Gateway Guide · Config · Callback · Code Starter" },
  ];
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-adm-border pb-3">
      <h2 className="flex items-center gap-2 text-lg font-bold"><Settings2 className="h-5 w-5" />Deposit Settings</h2>
      {view !== "overview" && <Button variant="ghost" onClick={() => { if (!dirty || window.confirm("Discard unsaved changes?")) { if (savedConfig) { setConfig(savedConfig); setAmountText(savedConfig[method].amounts.join(", ")); } setView("overview"); setDirty(false); } }}><ArrowLeft />All Settings</Button>}
    </div>
    {view === "overview" ? <div className="grid gap-3 sm:grid-cols-2">{items.map(item => <Button key={item.view} variant="ghost" onClick={() => setView(item.view)} className="h-auto min-h-24 justify-start whitespace-normal rounded-lg border border-adm-border bg-adm-bg p-4 text-left"><Settings2 className="shrink-0" /><span><span className="block text-base font-bold">{item.title}</span><span className="mt-1 block text-xs text-foreground/70">{item.subtitle}</span></span></Button>)}</div> : null}
    {view === "bd" && <AdminPayment />}
    {view === "pk" && <AdminPkGateways />}
    {view === "crypto" && <AdminUsdt />}
    {view === "types" && <AdminPaymentTypes />}
    {view === "developer" && <AdminGatewayDeveloper />}
    {view === "bonus" && (config ? <div className="space-y-4"><label className="block text-sm font-bold">Payment Method<select aria-label="Bonus payment method" className={inputClass} value={method} onChange={e => changeMethod(parseMigrationValue0(e.target.value))}>{Object.entries(names).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label><AdminDepositBonus bonus={config[method].bonus} busy={busy} onSave={save} onChange={bonus => { setConfig({ ...config, [method]: { ...config[method], bonus } }); setDirty(true); }} /></div> : loadFailed ? <Button onClick={() => load(method)}>Try Again</Button> : <p>Loading...</p>)}
    {view === "channels" && (config ? <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2"><label className="min-w-0 text-sm font-bold">Payment Method<select className={inputClass} value={method} onChange={e => changeMethod(parseMigrationValue0(e.target.value))}>{Object.entries(names).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label><label className="min-w-0 text-sm font-bold">Deposit Amounts<input aria-label="Deposit amount presets" className={inputClass} value={amountText} onChange={e => { setAmountText(e.target.value); setDirty(true); }} /></label></div>
      <h3 className="font-bold">Payment channels</h3>
      <div className="space-y-2">{config[method].channels.map((channel, index) => <div key={channel.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b border-adm-border pb-3 sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_auto]">
        <input aria-label={`Channel ${index + 1} active`} type="checkbox" checked={channel.enabled} onChange={e => updateChannels(config[method].channels.map(c => c.id === channel.id ? { ...c, enabled: e.target.checked } : c))} />
        <input aria-label={`Channel ${index + 1} name`} className={inputClass} value={channel.label} onChange={e => updateChannels(config[method].channels.map(c => c.id === channel.id ? { ...c, label: e.target.value } : c))} />
        <select aria-label={`Channel ${index + 1} gateway`} className={`${inputClass} col-start-2 row-start-2 sm:col-start-3 sm:row-start-1`} value={channel.provider} onChange={e => updateChannels(config[method].channels.map(c => c.id === channel.id ? { ...c, provider: parseMigrationValue1(e.target.value) } : c))}>{(method === "bkash" || method === "nagad" ? BD_PROVIDERS : method === "jazzcash" || method === "easypaisa" ? PK_PROVIDERS : ["default"]).map(p => <option key={p} value={p}>{providerNames[p]}</option>)}</select>
        <Button className="col-start-3 row-start-1 sm:col-start-4" size="icon" variant="ghost" title="Delete channel" aria-label={`Delete channel ${index + 1}`} disabled={config[method].channels.length === 1} onClick={() => updateChannels(config[method].channels.filter(c => c.id !== channel.id))}><Trash2 /></Button>
      </div>)}</div>
      <div className="flex justify-between gap-3"><Button variant="ghost" className="border border-adm-border bg-adm-panel text-foreground" disabled={config[method].channels.length >= 10} onClick={() => updateChannels([...config[method].channels, { id: crypto.randomUUID(), label: `Channel ${config[method].channels.length + 1}`, enabled: true, provider: "default" }])}><Plus />Add channel</Button><Button disabled={busy} onClick={save}><Save />{busy ? "Saving..." : "Save"}</Button></div>
    </div> : loadFailed ? <div><p>Settings failed to load</p><Button onClick={() => load(method)}>Try Again</Button></div> : <p>Loading...</p>)}
  </div>;
}
function parseMigrationValue0(input: unknown): DepositMethod {
  
  if (!migrationScoped2(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue1(input: unknown): "default" | "lgpay" | "astropay" | "gopay" | "boompay" | "starpago" | "karopay" {
  
  if (!migrationScoped3(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationScoped2(value: unknown): value is DepositMethod { return (value === "usdt" || value === "nagad" || value === "bkash" || value === "sm-bkash" || value === "sm-nagad" || value === "jazzcash" || value === "easypaisa" || value === "bep20"); }

function migrationScoped3(value: unknown): value is "default" | "lgpay" | "astropay" | "gopay" | "boompay" | "starpago" | "karopay" { return (value === "default" || value === "boompay" || value === "starpago" || value === "karopay" || value === "lgpay" || value === "astropay" || value === "gopay"); }
