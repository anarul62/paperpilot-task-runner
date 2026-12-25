import { useEffect, useState } from "react";
import { toast } from "@/lib/i18n/toast";
import { QRCodeSVG } from "qrcode.react";
import { adminPass } from "@/lib/admin-data";
import { BEP20_RE, PK_NUMBER_RE, TRC20_RE, getUsdtAdmin, saveUsdtAdmin, type UsdtConfig } from "@/lib/usdt.functions";
import { AdminCard } from "./AdminShell";

const inputCls = "mt-1 w-full rounded-xl bg-adm-bg px-3 py-2.5 text-[14px] outline-none";

type Key = "trc20" | "bep20" | "jazzcash" | "easypaisa";
const META: Record<Key, { title: string; re: RegExp; hint: string; qr: boolean; placeholder: string }> = {
  trc20: { title: "USDT-TRC20", re: TRC20_RE, hint: "Starts with T, 34 characters", qr: true, placeholder: "T..." },
  bep20: { title: "USDT-BEP20", re: BEP20_RE, hint: "Starts with 0x, 42 characters", qr: true, placeholder: "0x..." },
  jazzcash: { title: "JazzCash", re: PK_NUMBER_RE, hint: "10–13 digit number", qr: false, placeholder: "03XXXXXXXXX" },
  easypaisa: { title: "Easypaisa", re: PK_NUMBER_RE, hint: "10–13 digit number", qr: false, placeholder: "03XXXXXXXXX" },
};

function getM(cfg: UsdtConfig, k: Key) {
  return k === "trc20" ? { enabled: cfg.enabled, list: cfg.addresses } : cfg.extra[k];
}
function setM(cfg: UsdtConfig, k: Key, m: { enabled: boolean; list: string[] }): UsdtConfig {
  if (k === "trc20") return { ...cfg, enabled: m.enabled, addresses: m.list };
  return { ...cfg, extra: { ...cfg.extra, [k]: m } };
}

function MethodCard({ k, cfg, save }: { k: Key; cfg: UsdtConfig; save: (c: UsdtConfig) => Promise<boolean> }) {
  const meta = META[k];
  const m = getM(cfg, k);
  const [draft, setDraft] = useState("");
  const [editIdx, setEditIdx] = useState<number | null>(null);
  const valid = meta.re.test(draft.trim());

  const submit = async () => {
    const a = draft.trim();
    if (!meta.re.test(a)) { toast.error(`Invalid ${meta.title} (${meta.hint})`); return; }
    const list = [...m.list];
    if (editIdx === null) list.push(a); else list[editIdx] = a;
    if (await save(setM(cfg, k, { ...m, list }))) { setDraft(""); setEditIdx(null); }
  };

  return (
    <AdminCard title={meta.title}>
      <label className="flex items-center justify-between text-[14px] font-bold">
        <span>{meta.title} <span className={m.enabled ? "text-adm-green" : "text-destructive"}>{m.enabled ? "Active" : "Disabled"}</span></span>
        <input type="checkbox" checked={m.enabled} onChange={(e) => save(setM(cfg, k, { ...m, enabled: e.target.checked }))} className="h-5 w-5" />
      </label>
      {!meta.qr && <p className="mt-1 text-[12px] opacity-70">Manual: User will send money to this number and provide TrxID. Gateway API will be added later.</p>}

      <p className="mt-3 text-[13px] font-bold">{editIdx === null ? `New ${meta.qr ? "Address" : "Number"}` : "Edit"}</p>
      <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={meta.placeholder} className={inputCls} />
      {meta.qr && valid && (
        <div className="mt-2 flex justify-center rounded-xl bg-background p-3"><QRCodeSVG value={draft.trim()} size={140} /></div>
      )}
      <div className="mt-2 flex gap-2">
        <button onClick={submit} className="flex-1 rounded-xl bg-adm-bg py-2.5 font-bold">{editIdx === null ? "Add" : "Update"}</button>
        {editIdx !== null && <button onClick={() => { setEditIdx(null); setDraft(""); }} className="rounded-xl bg-adm-bg px-4 py-2.5">canceled</button>}
      </div>

      <ul className="mt-4 space-y-3">
        {m.list.length === 0 && <li className="text-[13px] opacity-70">Nothing here</li>}
        {m.list.map((a, i) => (
          <li key={a + i} className="flex items-center gap-3 rounded-xl bg-adm-bg p-2">
            {meta.qr && <div className="shrink-0 rounded bg-background p-1"><QRCodeSVG value={a} size={64} /></div>}
            <div className="min-w-0 flex-1">
              <p className="break-all text-[12px]">{a}</p>
              <div className="mt-1 flex gap-2 text-[12px] font-bold">
                <button onClick={() => { setEditIdx(i); setDraft(a); }}>Edit</button>
                <button className="text-destructive" onClick={() => { if (confirm("Delete?")) save(setM(cfg, k, { ...m, list: m.list.filter((_, j) => j !== i) })).catch(() => undefined); }}>Delete</button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </AdminCard>
  );
}

export function AdminUsdt() {
  const [cfg, setCfg] = useState<UsdtConfig | null>(null);
  const [err, setErr] = useState(false);
  const [rate, setRate] = useState("");
  const [bonus, setBonus] = useState("");

  const load = () => {
    setErr(false);
    getUsdtAdmin({ data: { password: adminPass() } })
      .then((c) => { setCfg(c); setRate(String(c.rate)); setBonus(String(c.bonus)); })
      .catch(() => setErr(true));
  };
  useEffect(load, []);

  const save = async (next: UsdtConfig) => {
    try {
      const s = await saveUsdtAdmin({ data: { password: adminPass(), ...next } });
      setCfg(s);
      toast.success("has been saved");
      return true;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      const m = msg.match(/Error [^"]+/);
      toast.error(m ? m[0] : "Not saved");
      return false;
    }
  };

  if (err)
    return (
      <AdminCard title="Crypto & Wallets">
        <p className="text-[14px]">Failed to load — please log in again.</p>
        <button onClick={load} className="mt-2 rounded-xl bg-adm-bg px-4 py-2 font-bold">Try Again</button>
      </AdminCard>
    );
  if (!cfg) return <AdminCard title="Crypto & Wallets"><p>Loading...</p></AdminCard>;

  return (
    <>
      <AdminCard title="USDT Rate (TRC20 and BEP20)">
        <div className="grid grid-cols-2 gap-2">
          <label className="block text-[13px] font-bold">1 USDT = Amount
            <input value={rate} onChange={(e) => setRate(e.target.value.replace(/[^\d.]/g, ""))} className={inputCls} />
          </label>
          <label className="block text-[13px] font-bold">bonus %
            <input value={bonus} onChange={(e) => setBonus(e.target.value.replace(/[^\d.]/g, ""))} className={inputCls} />
          </label>
        </div>
        <button
          onClick={() => {
            const r = Number(rate), b = Number(bonus);
            if (!(r > 0) || !(b >= 0)) { toast.error("Enter a valid rate"); return; }
            save({ ...cfg, rate: r, bonus: b }).catch(() => undefined);
          }}
          className="mt-2 w-full rounded-xl bg-adm-bg py-2.5 font-bold"
        >Save rate</button>
      </AdminCard>
      {(["trc20", "bep20", "jazzcash", "easypaisa"] as Key[]).map((k) => (
        <MethodCard key={k} k={k} cfg={cfg} save={save} />
      ))}
    </>
  );
}
