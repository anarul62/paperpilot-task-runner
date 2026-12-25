import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "@/lib/i18n/toast";
import { DEFAULT_SUPPORT_CONFIG, type SupportConfig, type SupportTopic } from "@/lib/support-config";
import { adminPass } from "@/lib/admin-data";
import { AdminCard, admBtn, admInput } from "@/components/admin/AdminShell";
import { getSupportConfig, saveSupportConfig } from "@/lib/support-chat.functions";

const TOPIC_LABEL: Record<SupportTopic, string> = { deposit: "Deposit", withdraw: "Withdrawal", other: "Other" };

/** Admin editor for the chat welcome text and menu options with their auto replies. */
export function AutoReplyEditor() {
  const [cfg, setCfg] = useState<SupportConfig | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    getSupportConfig().then(setCfg).catch(() => setCfg(DEFAULT_SUPPORT_CONFIG));
  }, []);
  if (!cfg) return <AdminCard title="Auto Reply"><p className="py-6 text-center opacity-60">Loading...</p></AdminCard>;
  const setOpt = (i: number, patch: Partial<SupportConfig["options"][number]>) =>
    setCfg({ ...cfg, options: cfg.options.map((o, j) => (j === i ? { ...o, ...patch } : o)) });
  const save = () => {
    setSaving(true);
    saveSupportConfig({ data: { password: adminPass(), config: cfg } })
      .then(() => toast.success("has been saved"))
      .catch(() => toast.error("Not saved — fill in all fields"))
      .finally(() => setSaving(false));
  };
  return (
    <AdminCard title="Auto Reply — Welcome message and options">
      <label htmlFor="support-welcome" className="mb-1 block text-[13px] font-semibold">Welcome message</label>
      <textarea id="support-welcome" value={cfg.welcome} onChange={(e) => setCfg({ ...cfg, welcome: e.target.value })} rows={3} className={admInput} />
      <p className="mt-3 text-[13px] opacity-70">An auto-reply will be sent if the player selects an option below। "Type will open" If enabled, players will be able to send messages।</p>
      <div className="mt-2 space-y-3">
        {cfg.options.map((o, i) => (
          <div key={o.id} className="space-y-2 rounded-xl border border-adm-border bg-adm-red-dark p-3">
            <div className="flex gap-2">
              <input value={o.label} onChange={(e) => setOpt(i, { label: e.target.value })} placeholder="Option Name" className={admInput} />
              <button type="button" aria-label="Delete" disabled={cfg.options.length <= 1} onClick={() => setCfg({ ...cfg, options: cfg.options.filter((_, j) => j !== i) })} className="rounded-lg border border-adm-border px-2 disabled:opacity-40">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <textarea value={o.reply} onChange={(e) => setOpt(i, { reply: e.target.value })} rows={3} placeholder="Auto Reply" className={admInput} />
            <div className="flex flex-wrap items-center gap-2 text-[13px]">
              {(parseMigrationValue0(Object.keys(TOPIC_LABEL))).map((tp) => (
                <button key={tp} type="button" onClick={() => setOpt(i, { topic: tp })} className={`rounded-full border border-adm-border px-3 py-1 ${o.topic === tp ? "bg-adm-blue text-white" : ""}`}>
                  {TOPIC_LABEL[tp]}
                </button>
              ))}
              <label className="ml-auto flex items-center gap-1">
                <input type="checkbox" checked={o.unlock} onChange={(e) => setOpt(i, { unlock: e.target.checked })} /> Type will open
              </label>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={cfg.options.length >= 12} onClick={() => setCfg({ ...cfg, options: [...cfg.options, { id: crypto.randomUUID().slice(0, 8), label: "New Option", reply: "", topic: "other", unlock: true }] })} className="flex items-center gap-1 rounded-lg border border-adm-border px-3 py-2 text-[14px] font-semibold">
          <Plus className="h-4 w-4" /> Add Option
        </button>
        <button type="button" onClick={() => setCfg(DEFAULT_SUPPORT_CONFIG)} className="rounded-lg border border-adm-border px-3 py-2 text-[14px]">Default</button>
        <button type="button" disabled={saving} onClick={save} className={`${admBtn} ml-auto`}>SAVE</button>
      </div>
    </AdminCard>
  );
}

function parseMigrationValue0(input: unknown): SupportTopic[] {
  
  if (!migrationScoped5(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationScoped5(value: unknown): value is SupportTopic[] { return (Array.isArray(value) && value.every((item0: unknown) => (item0 === "deposit" || item0 === "withdraw" || item0 === "other"))); }
