import { Field, PoolEditor, fmtTime } from "./PaymentFields";
import { adminPass } from "@/lib/admin-data";
import { useEffect, useState } from "react";
import { toast } from "@/lib/i18n/toast";
import { AdminCard } from "./AdminShell";
import { Button } from "@/components/ui/button";
import { getPaySettings, savePaySettings, listPayOrders, testPayGateway, testPayinCallbackFn } from "@/lib/lgpay.functions";

type Settings = Awaited<ReturnType<typeof getPaySettings>>;
type Order = Awaited<ReturnType<typeof listPayOrders>>[number];
type TestResult = Awaited<ReturnType<typeof testPayGateway>>;
type CbResult = Awaited<ReturnType<typeof testPayinCallbackFn>>;

export function AdminPayment() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const [only, setOnly] = useState<"all" | "with" | "without">("all");
  const [testing, setTesting] = useState(false);
  const [test, setTest] = useState<TestResult | null>(null);
  const [cbOrder, setCbOrder] = useState("");
  const [cbBusy, setCbBusy] = useState(false);
  const [cb, setCb] = useState<CbResult | null>(null);
  const [editor, setEditor] = useState("lgpay");
  const origin = typeof window === "undefined" ? "" : window.location.origin;

  const runTest = async () => {
    setTesting(true);
    setTest(null);
    try {
      const res = await testPayGateway({ data: { password: adminPass() } });
      setTest(res);
      if (res.ok) toast.success("Gateway integration fully working ✔");
      else toast.error("Gateway connection problem");
    } catch {
      toast.error("Could not run test");
    } finally {
      setTesting(false);
    }
  };

  const runCallbackTest = async () => {
    setCbBusy(true);
    setCb(null);
    try {
      const res = await testPayinCallbackFn({
        data: { password: adminPass(), orderSn: cbOrder.trim(), origin },
      });
      setCb(res);
      if (res.ok) toast.success("Payin callback test passed ✔");
      else toast.error("Callback test failed");
    } catch {
      toast.error("Could not run callback test");
    } finally {
      setCbBusy(false);
    }
  };




  useEffect(() => {
    getPaySettings({ data: { password: adminPass() } })
      .then(setSettings)
      .catch(() => toast.error("Settings failed to load"));
    let stop = false;
    const sync = () =>
      listPayOrders({ data: { password: adminPass() } })
        .then((rows) => {
          if (!stop) setOrders(rows);
          return rows;
        })
        .catch(() => undefined);
    void sync();
    const id = window.setInterval(() => void sync(), 5000);
    return () => {
      stop = true;
      window.clearInterval(id);
    };
  }, []);

  if (!settings) {
    return <p className="rounded-2xl bg-adm-red p-6 text-center text-[15px]">Loading...</p>;
  }

  const patch = (p: Partial<Settings>) => setSettings({ ...settings, ...p });

  /** Toggles save straight away so an ON switch can never be lost by forgetting Save. */
  const patchNow = async (p: Partial<Settings>) => {
    const next = { ...settings, ...p };
    setSettings(next);
    try {
      const saved = await savePaySettings({ data: { password: adminPass(), ...next } });
      setSettings(saved);
      toast.success("has been saved");
    } catch {
      toast.error("Not saved");
    }
  };

  const term = q.trim().toLowerCase();
  const filtered = orders.filter((o) => {
    const trx = (o.trx_id ?? "").trim();
    if (only === "with" && trx === "") return false;
    if (only === "without" && trx !== "") return false;
    if (term === "") return true;
    return [o.order_sn, o.phone, trx, o.trade_type, String(o.amount)]
      .join(" ")
      .toLowerCase()
      .includes(term);
  });


  const save = async () => {
    setBusy(true);
    try {
      const next = await savePaySettings({ data: { password: adminPass(), ...settings } });
      setSettings(next);
      toast.success("Deposit gateway settings saved");
    } catch {
      toast.error("Not saved");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <AdminCard title="Bangladesh Gateway">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={settings.gateway_enabled} onChange={e => void patchNow({ gateway_enabled: e.target.checked })} />Gateway Active</label>
          <label className="flex items-center gap-2 text-sm">Default Gateway<select value={settings.provider} onChange={e => void patchNow({ provider: e.target.value })} className="rounded-md border border-adm-border bg-adm-bg p-2"><option value="lgpay">LG Pay</option><option value="astropay">AstroPay</option><option value="gopay">Go Pay</option></select></label>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ["AstroPay", "astropay"],
              ["Go Pay (Old)", "gopay"],
              ["LG Pay", "lgpay"],
            ] as const
          ).map(([label, value]) => (
            <Button
              key={value}
              type="button"
              onClick={() => setEditor(value)}
              className={`rounded-xl px-3 py-2.5 text-[13px] font-bold ${
                editor === value ? "bg-adm-green text-adm-bg" : "bg-adm-bg text-foreground"
              }`}
            >
              {label}
            </Button>
          ))}
        </div>
        {editor === "lgpay" ? (
          <div className="mt-3 rounded-xl border border-adm-border p-3">
            <p className="text-[14px] font-bold">LG Pay Settings</p>
            <Field label="LG App ID" value={settings.lg_app_id} onChange={(v) => patch({ lg_app_id: v.trim() })} />
            <Field label="LG Secret Key" value={settings.lg_secret_key} onChange={(v) => patch({ lg_secret_key: v.trim() })} />
            <Field label="LG API URL" value={settings.lg_api_url} onChange={(v) => patch({ lg_api_url: v.trim() })} placeholder="https://www.lg-pay.com/api/order/create" />
            <Field label="bKash pay type name" value={settings.lg_trade_bkash} onChange={(v) => patch({ lg_trade_bkash: v })} />
            <Field label="Nagad pay type name" value={settings.lg_trade_nagad} onChange={(v) => patch({ lg_trade_nagad: v })} />
            <p className="mt-2 text-[12px] font-bold text-foreground/80">LG Pay notify URL</p>
            <p className="break-all text-[12px] text-foreground/70">{origin}/api/public/lgpay/lgwebhook</p>
            <button
              type="button"
              disabled={busy}
              onClick={save}
              className="mt-3 w-full rounded-xl bg-adm-green py-3 text-[15px] font-bold text-adm-bg active:scale-95 disabled:opacity-60"
            >
              Save LG Pay Settings
            </button>
          </div>
        ) : null}
        {editor === "astropay" && <>
        <Field
          label="Merchant Key"
          value={settings.astro_merchant_key}
          onChange={(v) => patch({ astro_merchant_key: v.trim() })}
        />
        <Field
          label="Secret Key"
          value={settings.astro_secret_key}
          onChange={(v) => patch({ astro_secret_key: v.trim() })}
        />
        <Field
          label="API Base URL"
          value={settings.astro_api_url}
          onChange={(v) => patch({ astro_api_url: v.trim() })}
          placeholder="https://api.gpay.one"
        />
        <div className="mt-3 rounded-xl bg-adm-bg p-3">
          <p className="text-[12px] font-bold text-foreground/80">Webhook (notify) URL</p>
          <p className="mt-1 break-all text-[12px] text-foreground/70">
            {origin}/api/public/astropay/notify
          </p>
          <p className="mt-2 text-[12px] text-foreground/70">
            AstroPay-must whitelist this server’s IP in, otherwise 403 error will occur।
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={save}
          className="mt-4 w-full rounded-xl bg-adm-green py-3 text-[15px] font-bold text-adm-bg active:scale-95 disabled:opacity-60"
        >
          Save AstroPay Settings
        </button>
        <button
          type="button"
          disabled={testing}
          onClick={runTest}
          className="mt-2 w-full rounded-xl bg-adm-bg py-3 text-[15px] font-bold text-foreground active:scale-95 disabled:opacity-60"
        >
          {testing ? "Checking..." : "Check Integration (Live)"}
        </button>

        {test && (
          <div
            className={`mt-3 rounded-xl p-3 text-[13px] font-extrabold ${
              test.ok ? "bg-adm-green text-adm-bg" : "bg-adm-red text-foreground"
            }`}
          >
            {test.verdict || (test.ok ? "✅ Everything is fine" : "❌ Issue detected")}
          </div>
        )}

        {test?.dashboard && (
          <div className="mt-3 rounded-xl bg-adm-bg p-3">
            <p className="text-[13px] font-extrabold">Balance & Dashboard Summary</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {[
                ["Balance", test.dashboard.balance],
                ["Freeze Balance", test.dashboard.freezeBalance],
                ["Today’s Deposits", `${test.dashboard.todayCollectionAmount} (${test.dashboard.todayCollectionCount})`],
                ["Yesterday’s Deposits", `${test.dashboard.yesterdayCollectionAmount} (${test.dashboard.yesterdayCollectionCount})`],
                ["Today’s Withdrawals", `${test.dashboard.todayPaymentAmount} (${test.dashboard.todayPaymentCount})`],
                ["Yesterday’s Withdrawals", `${test.dashboard.yesterdayPaymentAmount} (${test.dashboard.yesterdayPaymentCount})`],
              ].map(([k, v]) => (
                <div key={k} className="rounded-lg bg-adm-red p-2">
                  <p className="text-[11px] text-foreground/70">{k}</p>
                  <p className="text-[14px] font-extrabold">{v}</p>
                </div>
              ))}
            </div>
            <p className="mt-2 break-all text-[12px] text-foreground/70">
              Whitelist IP: {test.dashboard.whitelistIPs.join(", ") || "—"}
            </p>
            <p className="mt-1 break-all text-[12px] text-foreground/70">
              Last Login: {test.dashboard.lastLogin || "—"} · {test.dashboard.lastIP || "—"} · MID{" "}
              {test.dashboard.mid || "—"}
            </p>
          </div>
        )}

        <div className="mt-4 rounded-xl bg-adm-bg p-3">
          <p className="text-[13px] font-extrabold">Payin Callback Testing</p>
          <p className="mt-1 text-[12px] text-foreground/70">
            Enter order number (leave blank for latest order), then test to run the actual callback handler
            will work — status will be verified directly from AstroPay, so fake balance won’t be added।
          </p>
          <input
            value={cbOrder}
            onChange={(e) => setCbOrder(e.target.value)}
            placeholder="Order SN (optional)"
            aria-label="Order SN"
            className="mt-2 w-full rounded-xl bg-adm-red px-3 py-2.5 text-[14px] outline-none"
          />
          <button
            type="button"
            disabled={cbBusy}
            onClick={runCallbackTest}
            className="mt-2 w-full rounded-xl bg-adm-green py-3 text-[15px] font-bold text-adm-bg active:scale-95 disabled:opacity-60"
          >
            {cbBusy ? "Testing..." : "Test Payin Callback"}
          </button>
          {cb && (
            <div className="mt-3">
              <p className={`text-[13px] font-extrabold ${cb.ok ? "text-adm-green" : "text-foreground"}`}>
                {cb.ok ? "✔ Callback OK" : "✖ Callback issue"} {cb.orderSn ? `· ${cb.orderSn}` : ""}
              </p>
              <ul className="mt-2 space-y-1.5">
                {cb.steps.map((s) => (
                  <li key={s.label} className="text-[12px]">
                    <span className="font-bold">
                      {s.ok ? "✔" : "✖"} {s.label}:
                    </span>{" "}
                    <span className="break-all text-foreground/70">{s.detail}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        </>}
      </AdminCard>

      {editor === "gopay" && <AdminCard title="Go Pay Gateway">
        <button
          type="button"
          onClick={() => void patchNow({ gateway_enabled: !settings.gateway_enabled })}
          className={`flex w-full items-center justify-between rounded-xl px-3 py-3 text-[14px] font-bold ${
            settings.gateway_enabled ? "bg-adm-green text-adm-bg" : "bg-adm-bg text-foreground"
          }`}
        >
          <span>User Deposit Payment Gateway</span>
          <span>{settings.gateway_enabled ? "ON" : "OFF"}</span>
        </button>
        <p className="mt-2 text-[12px] text-foreground/70">
          ON enabled, when a user deposits they will be redirected directly to the Go Pay payment page, and upon successful payment
          callback balance will be added automatically via।
        </p>

        <Field
          label="APP KEY"
          value={settings.app_id}
          onChange={(v) => patch({ app_id: v })}
        />

        <Field
          label="Secret Key"
          value={settings.secret_key}
          onChange={(v) => patch({ secret_key: v })}
        />
        <Field
          label="Merchant Name"
          value={settings.merchant_name}
          onChange={(v) => patch({ merchant_name: v })}
        />
        <Field label="API URL" value={settings.api_url} onChange={(v) => patch({ api_url: v })} />

        <button
          type="button"
          disabled={testing}
          onClick={runTest}
          className="mt-4 w-full rounded-xl bg-adm-green py-3 text-[15px] font-bold text-adm-bg active:scale-95 disabled:opacity-60"
        >
          {testing ? "Testing..." : "Test Go Pay Connection"}
        </button>
        <p className="mt-2 text-[12px] text-foreground/70">
          API URL Checks if reachable and if DNS resolves. Tests using saved settings।
        </p>

        {test && (
          <div className="mt-3 rounded-xl bg-adm-bg p-3">
            <p className={`text-[14px] font-extrabold ${test.ok ? "text-adm-green" : "text-foreground"}`}>
              {test.ok ? "✔ Connection OK" : "✖ Connection issue"}
              {test.host ? ` · ${test.host}` : ""}
            </p>
            <ul className="mt-2 space-y-1.5">
              {test.steps.map((s) => (
                <li key={s.label} className="text-[12px]">
                  <span className="font-bold">
                    {s.ok ? "✔" : "✖"} {s.label}:
                  </span>{" "}
                  <span className="break-all text-foreground/70">{s.detail}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </AdminCard>}


      <AdminCard title="Gateway Deposit (Normal bKash / Nagad)">
        <button
          type="button"
          onClick={() => void patchNow({ normal_enabled: !settings.normal_enabled })}
          className={`flex w-full items-center justify-between rounded-xl px-3 py-3 text-[14px] font-bold ${
            settings.normal_enabled ? "bg-adm-green text-adm-bg" : "bg-adm-bg text-foreground"
          }`}
        >
          <span>Gateway Deposit (NAGAD + Bkash)</span>
          <span>{settings.normal_enabled ? "ON" : "OFF"}</span>
        </button>
        <p className="mt-2 text-[12px] text-foreground/70">
          OFF will make it normal from deposit and withdrawal agent charge pages "NAGAD" and "Bkash" Both options
          will disappear. Send Money Nagad / Send Money Bkash options will remain as before. When turned ON again
          Will return।
        </p>
        <button
          type="button"
          disabled={busy}
          onClick={save}
          className="mt-4 w-full rounded-xl bg-adm-green py-3 text-[15px] font-bold text-adm-bg active:scale-95 disabled:opacity-60"
        >
          Save Gateway Deposit
        </button>
      </AdminCard>

      <AdminCard title="Deposit Method Order">
        <p className="text-[12px] text-foreground/70">
          Enter a number for each method (1 = will show first). Changing the number updates the order on the deposit page
          Will change।
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {(
            [
              ["NAGAD", "order_nagad"],
              ["Bkash", "order_bkash"],
              ["Send Money Nagad", "order_sm_nagad"],
              ["Send Money Bkash", "order_sm_bkash"],
            ] as const
          ).map(([label, key]) => (
            <label key={key} className="block">
              <span className="text-[13px] font-bold text-foreground/80">{label}</span>
              <input
                value={String(settings[key] ?? "")}
                onChange={(e) => {
                  const n = Number(e.target.value.replace(/[^\d]/g, ""));
                  patch({ [key]: Math.min(99, Math.max(1, n || 1)) });
                }}
                inputMode="numeric"
                aria-label={`${label} order`}
                className="mt-1 w-full rounded-xl bg-adm-bg px-3 py-2.5 text-[14px] outline-none"
              />
            </label>
          ))}
        </div>
      </AdminCard>

      <AdminCard title="Manual Deposit Number">
        <button
          type="button"
          onClick={() => void patchNow({ manual_enabled: !settings.manual_enabled })}
          className={`flex w-full items-center justify-between rounded-xl px-3 py-3 text-[14px] font-bold ${
            settings.manual_enabled ? "bg-adm-green text-adm-bg" : "bg-adm-bg text-foreground"
          }`}
        >
          <span>Manual Deposit Number (Send Money)</span>
          <span>{settings.manual_enabled ? "ON" : "OFF"}</span>
        </button>
        <p className="mt-2 text-[12px] text-foreground/70">
          ON enabled, on the deposit page "Send Money Nagad" and "Send Money Bkash" options will be displayed, below
          numbers will auto-fill on that page. Turning OFF will hide both options।
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void patchNow({ manual_nagad_enabled: !settings.manual_nagad_enabled })}
            className={`rounded-xl px-3 py-2.5 text-[13px] font-bold ${
              settings.manual_nagad_enabled ? "bg-adm-green text-adm-bg" : "bg-adm-bg text-foreground"
            }`}
          >
            Nagad {settings.manual_nagad_enabled ? "ON" : "OFF"}
          </button>
          <button
            type="button"
            onClick={() => void patchNow({ manual_bkash_enabled: !settings.manual_bkash_enabled })}
            className={`rounded-xl px-3 py-2.5 text-[13px] font-bold ${
              settings.manual_bkash_enabled ? "bg-adm-green text-adm-bg" : "bg-adm-bg text-foreground"
            }`}
          >
            bKash {settings.manual_bkash_enabled ? "ON" : "OFF"}
          </button>
        </div>
        <p className="mt-2 text-[12px] text-foreground/70">
          Enable/disable Nagad or bKash individually — keep either or both।
        </p>
        <Field
          label="Nagad Send Money Number (Fixed)"
          value={settings.manual_nagad_number}
          onChange={(v) => patch({ manual_nagad_number: v })}
          placeholder="01XXXXXXXXX"
        />
        <Field
          label="bKash Send Money Number (Fixed)"
          value={settings.manual_bkash_number}
          onChange={(v) => patch({ manual_bkash_number: v })}
          placeholder="01XXXXXXXXX"
        />

        <PoolEditor
          label="bKash Random Numbers (Max 5)"
          random={settings.manual_bkash_random}
          pool={settings.manual_bkash_pool}
          onRandom={(v) => patch({ manual_bkash_random: v })}
          onPool={(v) => patch({ manual_bkash_pool: v })}
        />
        <PoolEditor
          label="Nagad Random Numbers (Max 5)"
          random={settings.manual_nagad_random}
          pool={settings.manual_nagad_pool}
          onRandom={(v) => patch({ manual_nagad_random: v })}
          onPool={(v) => patch({ manual_nagad_pool: v })}
        />
        <p className="mt-2 text-[12px] text-foreground/70">
          Random ON members will see these numbers in rotation (not the same number consecutively
          will not appear). If OFF, everyone will see the Fixed number above।
        </p>

        <button
          type="button"
          disabled={busy}
          onClick={save}
          className="mt-4 w-full rounded-xl bg-adm-green py-3 text-[15px] font-bold text-adm-bg active:scale-95 disabled:opacity-60"
        >
          Save Manual Numbers
        </button>
      </AdminCard>


      <AdminCard title="Trade Type">
        <Field
          label="bKash trade_type"
          value={settings.trade_bkash}
          onChange={(v) => patch({ trade_bkash: v })}
          placeholder="bKash"
        />
        <Field
          label="Nagad trade_type"
          value={settings.trade_nagad}
          onChange={(v) => patch({ trade_nagad: v })}
          placeholder="Nagad"
        />
        <Field
          label="INRUPI trade_type"
          value={settings.trade_inrupi}
          onChange={(v) => patch({ trade_inrupi: v })}
          placeholder="INRUPI"
        />
        <button
          type="button"
          disabled={busy}
          onClick={save}
          className="mt-4 w-full rounded-xl bg-adm-green py-3 text-[15px] font-bold text-adm-bg active:scale-95 disabled:opacity-60"
        >
          Save Settings
        </button>
      </AdminCard>

      <AdminCard title={`Gateway Orders (${filtered.length})`}>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search: order / phone / TrxID / amount"
          className="w-full rounded-xl bg-adm-bg px-3 py-2.5 text-[14px] outline-none"
        />
        <div className="mt-2 flex gap-2">
          {(
            [
              ["all", "All"],
              ["with", "TrxID available"],
              ["without", "No TrxID"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setOnly(k)}
              className={`flex-1 rounded-lg px-2 py-1.5 text-[12px] font-bold ${
                only === k ? "bg-adm-green text-adm-bg" : "bg-adm-bg text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <p className="mt-3 text-[14px] text-foreground/70">No gateway orders</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {filtered.map((o) => (
              <li key={o.order_sn} className="rounded-xl bg-adm-bg p-3">
                <div className="flex items-center justify-between">
                  <span className="text-[15px] font-extrabold">৳ {o.amount.toFixed(2)}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[12px] font-bold ${
                      o.status === "paid"
                        ? "bg-adm-green text-adm-bg"
                        : o.status === "failed"
                          ? "bg-adm-red-dark text-foreground"
                          : "bg-adm-red text-foreground"
                    }`}
                  >
                    {o.status}
                    {o.status === "paid" && !o.credited ? " (uncredited)" : ""}
                  </span>
                </div>
                <p className="text-[12px] text-foreground/70">
                  {o.method_label || o.trade_type} · {o.phone || "guest"}
                </p>
                <p className="break-all text-[12px] text-foreground/60">Order: {o.order_sn}</p>
                <p className="break-all text-[12px] text-foreground/60">
                  TrxID: {(o.trx_id ?? "").trim() === "" ? "—" : o.trx_id}
                </p>
                <p className="text-[12px] text-foreground/50">Created: {fmtTime(o.created_at)}</p>
                <p className="text-[12px] text-foreground/50">Paid: {fmtTime(o.paid_at)}</p>
              </li>
            ))}
          </ul>
        )}
      </AdminCard>

    </div>
  );
}
