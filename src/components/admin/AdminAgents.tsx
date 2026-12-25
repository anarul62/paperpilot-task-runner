import { useEffect, useState } from "react";
import { toast } from "@/lib/i18n/toast";
import { adminPass } from "@/lib/admin-data";
import {
  getAgentDetails,
  getAgentSettings,
  listAgents,
  saveAgentSettings,
  setAgent,
  setReferrer,
  type AgentRow,
} from "@/lib/agents.functions";

type Details = Awaited<ReturnType<typeof getAgentDetails>>;
const card = "rounded-2xl border border-adm-border bg-adm-panel p-5 text-adm-ink shadow-[0_2px_12px_-6px_rgba(15,23,42,0.18)]";
const input = "w-full rounded-lg border border-adm-border bg-adm-panel px-3 py-2 text-[14px] outline-none";
const btn = "shrink-0 whitespace-nowrap rounded-lg bg-adm-blue px-4 py-2 text-[14px] font-semibold text-adm-panel disabled:opacity-50";
const money = (n: number) => `৳${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

function DetailsModal({ uid, onClose }: { uid: string; onClose: () => void }) {
  const [d, setD] = useState<Details | null>(null);
  useEffect(() => {
    getAgentDetails({ data: { password: adminPass(), uid } })
      .then(setD)
      .catch((e: Error) => {
        toast.error(e.message);
        onClose();
      });
  }, [uid, onClose]);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-adm-ink/40 p-4" role="button" tabIndex={0} aria-label="Close dialog" onClick={(event) => { if (event.target === event.currentTarget) { onClose(); } }} onKeyDown={(event) => { if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) { onClose(); } }}>
      <div className="max-h-[90vh] w-full max-w-4xl overflow-auto rounded-2xl bg-adm-panel p-6 text-adm-ink" >
        <div className="flex items-center justify-between">
          <h3 className="text-[18px] font-bold">Agent Details</h3>
          <button type="button" onClick={onClose} className="text-[20px]">×</button>
        </div>
        {!d ? (
          <p className="py-10 text-center">Loading…</p>
        ) : (
          <>
            <div className="mt-4 grid gap-6 md:grid-cols-2">
              <div className="space-y-2 text-[14px]">
                <p className="font-semibold">Agent Information</p>
                <p>User ID: <b>{d.uid}</b></p>
                <p>Mobile: <b>{d.phone}</b></p>
                <p>Own Code: <b>{d.uid}</b></p>
                <p>Salary: <b>{money(d.salary)}</b> / {d.salaryType}</p>
                <p>Referral bonus/person: <b>{d.bonus === null ? "Default" : money(d.bonus)}</b></p>
                <p>Referral income: <b>{money(d.earned)}</b></p>
              </div>
              <div>
                <p className="font-semibold">Performance Summary</p>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div><p className="text-[22px] font-bold">{d.totalUsers}</p><p className="text-[12px]">Total Users</p></div>
                  <div><p className="text-[22px] font-bold">{money(d.totalRecharge)}</p><p className="text-[12px]">Total Recharge</p></div>
                  <div><p className="text-[22px] font-bold">{money(d.totalWithdrawal)}</p><p className="text-[12px]">Total Withdrawal</p></div>
                </div>
              </div>
            </div>
            <p className="mt-6 font-semibold">User Distribution by Level</p>
            <div className="mt-2 grid grid-cols-3 gap-2 md:grid-cols-6">
              {d.levels.map((n, i) => (
                <div key={i} className="rounded-xl border border-adm-border p-3 text-center">
                  <p className="text-[20px] font-bold">{n}</p>
                  <p className="text-[12px]">lvl{i + 1}</p>
                </div>
              ))}
            </div>
            <p className="mt-6 font-semibold">Downline</p>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead>
                  <tr className="text-left">
                    {["Level", "UID", "Mobile", "Invited by", "Joined", "Deposit", "Withdrawal"].map((h) => (
                      <th key={h} className="whitespace-nowrap px-3 py-2">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {d.members.length === 0 ? (
                    <tr><td colSpan={7} className="px-3 py-6 text-center">No downline yet</td></tr>
                  ) : (
                    d.members.map((m) => (
                      <tr key={m.uid} className="border-t border-adm-border">
                        <td className="px-3 py-2">lvl{m.level}</td>
                        <td className="px-3 py-2">{m.uid}</td>
                        <td className="px-3 py-2">{m.phone}</td>
                        <td className="px-3 py-2">{m.parent}</td>
                        <td className="whitespace-nowrap px-3 py-2">{m.joined.slice(0, 10)}</td>
                        <td className="px-3 py-2">{money(m.deposit)}</td>
                        <td className="px-3 py-2">{money(m.withdrawal)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function AdminAgents({ mode }: { mode: "manage" | "downline" }) {
  const [rows, setRows] = useState<AgentRow[] | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [bonus, setBonus] = useState("5");
  const [form, setForm] = useState({ uid: "", salary: "0", salaryType: "day", bonus: "" });
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<string | null>(null);
  const [lookup, setLookup] = useState("");
  const [link, setLink] = useState({ child: "", parent: "" });
  const doLink = async () => {
    if (!link.child.trim()) {
      toast.error("Enter UID");
      return;
    }
    setBusy(true);
    try {
      await setReferrer({ data: { password: adminPass(), uid: link.child.trim(), inviter: link.parent.trim() } });
      toast.success("Linked");
      setLink({ child: "", parent: "" });
      void load();
    } catch (e) {
      toast.error((parseMigrationValue0(e)).message);
    }
    setBusy(false);
  };

  const load = () =>
    listAgents({ data: { password: adminPass() } })
      .then(setRows)
      .catch(() => setRows([]));
  useEffect(() => {
    void load();
    void getAgentSettings({ data: { password: adminPass() } })
      .then((s) => {
        setEnabled(s.referral_enabled);
        setBonus(String(s.referral_bonus));
      })
      .catch(() => undefined);
  }, []);

  const saveSettings = async () => {
    setBusy(true);
    try {
      await saveAgentSettings({ data: { password: adminPass(), referral_enabled: enabled, referral_bonus: Number(bonus) || 0 } });
      toast.success("Saved");
    } catch (e) {
      toast.error((parseMigrationValue1(e)).message);
    }
    setBusy(false);
  };

  const saveAgent = async (isAgent: boolean, uid = form.uid) => {
    if (!uid.trim()) {
      toast.error("Enter UID");
      return;
    }
    setBusy(true);
    try {
      await setAgent({
        data: {
          password: adminPass(),
          uid: uid.trim(),
          isAgent,
          ...(isAgent
            ? {
                salary: Number(form.salary) || 0,
                salaryType: parseMigrationValue2(form.salaryType),
                bonus: form.bonus === "" ? null : Number(form.bonus),
              }
            : {}),
        },
      });
      toast.success(isAgent ? "Agent saved" : "Agent removed");
      setForm({ uid: "", salary: "0", salaryType: "day", bonus: "" });
      void load();
    } catch (e) {
      toast.error((parseMigrationValue3(e)).message);
    }
    setBusy(false);
  };

  return (
    <div className="space-y-5">
      {mode === "manage" ? (
        <>
          <section className={card}>
            <h2 className="text-[17px] font-bold">Referral Bonus Settings</h2>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              <label className="flex items-center gap-2 text-[14px]">
                <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} /> Referral bonus on
              </label>
              <label className="text-[14px]">
                Bonus per referral (৳)
                <input className={input} type="number" value={bonus} onChange={(e) => setBonus(e.target.value)} />
              </label>
              <button type="button" className={`${btn} self-end`} disabled={busy} onClick={saveSettings}>Save</button>
            </div>
          </section>
          <section className={card}>
            <h2 className="text-[17px] font-bold">Make / Edit Agent</h2>
            <div className="mt-4 grid gap-3 md:grid-cols-5">
              <label className="text-[14px]">User UID<input className={input} value={form.uid} onChange={(e) => setForm({ ...form, uid: e.target.value })} /></label>
              <label className="text-[14px]">Salary (৳)<input className={input} type="number" value={form.salary} onChange={(e) => setForm({ ...form, salary: e.target.value })} /></label>
              <label className="text-[14px]">
                Salary Type
                <select className={input} value={form.salaryType} onChange={(e) => setForm({ ...form, salaryType: e.target.value })}>
                  <option value="day">Day</option>
                  <option value="week">Week</option>
                  <option value="month">Month</option>
                </select>
              </label>
              <label className="text-[14px]">Bonus/referral (blank = default)<input className={input} type="number" value={form.bonus} onChange={(e) => setForm({ ...form, bonus: e.target.value })} /></label>
              <button type="button" className={`${btn} self-end`} disabled={busy} onClick={() => saveAgent(true)}>Save Agent</button>
            </div>
          </section>
        </>
      ) : (
        <section className={card}>
          <h2 className="text-[17px] font-bold">Downline Details</h2>
          <p className="mt-1 text-[13px]">View any user’s downline using their UID.</p>
          <div className="mt-3 flex gap-2">
            <input
              className={input}
              placeholder="User UID"
              value={lookup}
              onChange={(e) => setLookup(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && lookup.trim() && setView(lookup.trim())}
            />
            <button type="button" className={btn} onClick={() => lookup.trim() && setView(lookup.trim())}>View</button>
          </div>
          <p className="mt-5 text-[14px] font-semibold">Link existing user to an inviter</p>
          <p className="mt-1 text-[13px]">Add old users (who joined without a link) to an agent’s downline.</p>
          <div className="mt-2 flex flex-wrap gap-2 md:flex-nowrap">
            <input className={input} placeholder="User UID (downline)" value={link.child} onChange={(e) => setLink({ ...link, child: e.target.value })} />
            <input className={input} placeholder="Inviter / Agent UID" value={link.parent} onChange={(e) => setLink({ ...link, parent: e.target.value })} />
            <button type="button" className={btn} disabled={busy} onClick={doLink}>Link</button>
          </div>
        </section>
      )}

      <section className={card}>
        <h2 className="text-[17px] font-bold">Agents</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-[14px]">
            <thead>
              <tr className="text-left">
                {["UID", "Mobile", "Salary", "Bonus/ref", "Direct refs", "Referral income", "Created", "Action"].map((h) => (
                  <th key={h} className="whitespace-nowrap px-3 py-2">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows === null ? (
                <tr><td colSpan={8} className="px-3 py-6 text-center">Loading…</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={8} className="px-3 py-6 text-center">No agents yet</td></tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.uid} className="border-t border-adm-border">
                    <td className="px-3 py-2">{r.uid}</td>
                    <td className="px-3 py-2">{r.phone}</td>
                    <td className="whitespace-nowrap px-3 py-2">{money(r.salary)} / {r.salaryType}</td>
                    <td className="px-3 py-2">{r.bonus === null ? "Default" : money(r.bonus)}</td>
                    <td className="px-3 py-2">{r.direct}</td>
                    <td className="px-3 py-2">{money(r.earned)}</td>
                    <td className="whitespace-nowrap px-3 py-2">{r.created_at.slice(0, 10)}</td>
                    <td className="whitespace-nowrap px-3 py-2">
                      <button type="button" className="mr-2 underline" onClick={() => setView(r.uid)}>Details</button>
                      {mode === "manage" ? (
                        <>
                          <button
                            type="button"
                            className="mr-2 underline"
                            onClick={() => setForm({ uid: r.uid, salary: String(r.salary), salaryType: r.salaryType, bonus: r.bonus === null ? "" : String(r.bonus) })}
                          >
                            Edit
                          </button>
                          <button type="button" className="underline" onClick={() => saveAgent(false, r.uid)}>Remove</button>
                        </>
                      ) : null}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
      {view ? <DetailsModal uid={view} onClose={() => setView(null)} /> : null}
    </div>
  );
}

function parseMigrationValue0(input: unknown): Error {
  
  if (!migrationScoped6(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue1(input: unknown): Error {
  
  if (!migrationScoped7(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue2(input: unknown): "day" | "week" | "month" {
  
  if (!migrationScoped8(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue3(input: unknown): Error {
  
  if (!migrationScoped9(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }

function migrationScoped6(value: unknown): value is Error { return (migrationRecord(value) && typeof value["name"] === "string" && typeof value["message"] === "string" && (value["stack"] === undefined || typeof value["stack"] === "string") && (value["cause"] === undefined || true)); }

function migrationScoped7(value: unknown): value is Error { return (migrationRecord(value) && typeof value["name"] === "string" && typeof value["message"] === "string" && (value["stack"] === undefined || typeof value["stack"] === "string") && (value["cause"] === undefined || true)); }

function migrationScoped8(value: unknown): value is "day" | "week" | "month" { return (value === "day" || value === "week" || value === "month"); }

function migrationScoped9(value: unknown): value is Error { return (migrationRecord(value) && typeof value["name"] === "string" && typeof value["message"] === "string" && (value["stack"] === undefined || typeof value["stack"] === "string") && (value["cause"] === undefined || true)); }
