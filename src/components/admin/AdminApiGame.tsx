import { useEffect, useState } from "react";
import { toast } from "@/lib/i18n/toast";
import { Check, Eye, EyeOff, Pencil } from "lucide-react";
import { AdminCard, admBtn } from "@/components/admin/AdminShell";
import { adminPass } from "@/lib/admin-data";
import { getApiGameSettings, saveApiGameSettings } from "@/lib/api-game.functions";
import { AdminGameDeveloper } from "./AdminGameDeveloper";

type Form = {
  getGameUrl: string;
  apiKey: string;
  secretKey: string;
  providerUrl: string;
  exitUrl: string;
};

const empty: Form = { getGameUrl: "", apiKey: "", secretKey: "", providerUrl: "", exitUrl: "" };

const inputCls =
  "mt-1 w-full rounded-lg border border-adm-border bg-transparent text-[inherit] px-3 py-2 text-[14px] outline-none focus:border-primary";

export function AdminApiGame({
  onReset,
  resetting,
}: {
  onReset: (adminPassword: string) => Promise<void>;
  resetting: boolean;
}) {
  const [form, setForm] = useState<Form>(empty);
  const [saving, setSaving] = useState(false);
  const [askPass, setAskPass] = useState(false);
  const [pass, setPass] = useState("");
  const [shown, setShown] = useState<Partial<Record<keyof Form, boolean>>>({});
  const [editing, setEditing] = useState<Partial<Record<keyof Form, boolean>>>({});

  useEffect(() => {
    void getApiGameSettings({ data: { password: adminPass() } })
      .then(setForm)
      .catch(() => toast.error("Settings failed to load"));
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      await saveApiGameSettings({ data: { password: adminPass(), ...form } });
      toast.success("Api Game Settings saved");
      setEditing({});
      setShown({});
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    }
    setSaving(false);
  };

  const confirmReset = async () => {
    if (!pass.trim()) {
      toast.error("Enter admin password");
      return;
    }
    if (!window.confirm("Reset all balances and history? This cannot be undone.")) return;
    await onReset(pass);
    setPass("");
    setAskPass(false);
  };

  const field = (key: keyof Form, label: string, secret = false) => {
    if (!secret) {
      return (
        <label className="mt-3 block text-[13px] font-medium">
          {label}
          <input
            type="text"
            value={form[key]}
            onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
            className={inputCls}
            autoComplete="off"
          />
        </label>
      );
    }
    const visible = !!shown[key];
    const editable = !!editing[key];
    return (
      <div className="mt-3 block text-[13px] font-medium">
        <label htmlFor={`api-${key}`}>{label}</label>
        <div className="mt-1 flex items-center gap-2">
          <input
            id={`api-${key}`}
            type={visible ? "text" : "password"}
            value={form[key]}
            readOnly={!editable}
            onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
            className={`${inputCls} mt-0 flex-1 ${editable ? "" : "opacity-80"}`}
            autoComplete="off"
          />
          <button
            type="button"
            aria-label={visible ? `Hide ${label}` : `Show ${label}`}
            onClick={() => setShown((s) => ({ ...s, [key]: !s[key] }))}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-adm-border"
          >
            {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
          <button
            type="button"
            aria-label={editable ? `Done editing ${label}` : `Edit ${label}`}
            onClick={() => setEditing((s) => ({ ...s, [key]: !s[key] }))}
            className={`flex h-10 shrink-0 items-center gap-1 rounded-lg px-3 text-[13px] font-bold ${
              editable ? "bg-primary text-primary-foreground" : "border border-adm-border"
            }`}
          >
            {editable ? <Check className="h-4 w-4" /> : <Pencil className="h-4 w-4" />}
            {editable ? "Done" : "Edit"}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3">
      <AdminCard title="Api Game Settings">
        {field("getGameUrl", "Get Game URL")}
        {field("apiKey", "API Key", true)}
        {field("secretKey", "Secret Key", true)}
        {field("providerUrl", "Provider URL")}
        {field("exitUrl", "Exit URL")}
        <button
          type="button"
          disabled={saving}
          onClick={save}
          className={`${admBtn} mt-4 w-full disabled:opacity-60`}
        >
          {saving ? "Saving..." : "SAVE"}
        </button>
      </AdminCard>

      <AdminGameDeveloper />
      <AdminCard title="All Reset (Balance + History)">
        <p className="text-[13px] leading-5 text-foreground/75">
          Resetting will set all user balances to 0 and delete all deposit & withdrawal history
          . Admin password required to reset।
        </p>
        {askPass ? (
          <>
            <input
              type="password"
              placeholder="Admin Password"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              className={`${inputCls} mt-3`}
              autoComplete="off"
            />
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setAskPass(false);
                  setPass("");
                }}
                className={`${admBtn} flex-1 bg-muted text-foreground`}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={resetting}
                onClick={confirmReset}
                className={`${admBtn} flex-1 bg-destructive disabled:opacity-60`}
              >
                {resetting ? "Resetting..." : "CONFIRM RESET"}
              </button>
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setAskPass(true)}
            className={`${admBtn} mt-3 w-full bg-destructive`}
          >
            RESET ALL NOW
          </button>
        )}
      </AdminCard>
    </div>
  );
}
