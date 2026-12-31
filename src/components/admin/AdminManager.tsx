import { useEffect, useState } from "react";
import { toast } from "@/lib/i18n/toast";
import { AlertTriangle, Eye, EyeOff, Trash2, UserPlus, X } from "lucide-react";
import { adminPass } from "@/lib/admin-data";
import { ADMIN_PERMISSIONS } from "@/lib/admin-permissions";
import {
  changeMainAdminPassword,
  changeOwnAdminPassword,
  createAdminUser,
  listAdminUsers,
  updateAdminUser,
} from "@/lib/admin-users.functions";
import { AdminCard } from "./AdminShell";

const inputCls =
  "h-10 w-full rounded-lg border border-adm-border bg-adm-bg px-3 text-[14px] outline-none focus:border-adm-blue";
const err = (e: unknown) => (e instanceof Error ? e.message : "Failed");

function PassInput({ id, value, onChange, placeholder, bad }: { id?: string; value: string; onChange: (v: string) => void; placeholder?: string; bad?: boolean }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={show ? "text" : "password"}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputCls} pr-10 ${bad ? "border-destructive" : ""}`}
      />
      <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide" : "Show"} className="absolute right-1 top-1 grid h-8 w-8 place-items-center opacity-70">
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

function strength(p: string) {
  let s = 0;
  if (p.length >= 6) s++;
  if (p.length >= 10) s++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
  if (/\d/.test(p)) s++;
  if (/[^a-zA-Z0-9]/.test(p)) s++;
  return s;
}

export function AdminPasswordPage({ owner }: { owner: boolean }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (next.length < 6) { toast.error("New password must be at least 6 characters"); return; }
    if (next !== again) { toast.error("The two new passwords do not match"); return; }
    setBusy(true);
    try {
      const fn = owner ? changeMainAdminPassword : changeOwnAdminPassword;
      await fn({ data: { credential: adminPass(), current, next } });
      toast.success("Password changed");
      setCurrent(""); setNext(""); setAgain("");
    } catch (e) { toast.error(err(e)); } finally { setBusy(false); }
  };
  return (
    <AdminCard title={owner ? "Main Admin Password" : "My Password"}>
      <div className="space-y-3 text-[13px] font-bold">
        <label htmlFor="admin-current-password" className="block">Current password<div className="mt-1"><PassInput id="admin-current-password" value={current} onChange={setCurrent} /></div></label>
        <label htmlFor="admin-new-password" className="block">New password<div className="mt-1"><PassInput id="admin-new-password" value={next} onChange={setNext} bad={next.length > 0 && next.length < 6} /></div></label>
        <label htmlFor="admin-repeat-password" className="block">Re-enter New Password<div className="mt-1"><PassInput id="admin-repeat-password" value={again} onChange={setAgain} bad={again.length > 0 && again !== next} /></div></label>
      </div>
      <button onClick={save} disabled={busy || !current || !next} className="mt-4 h-11 w-full rounded-xl bg-adm-blue font-bold text-background active:scale-[0.98] disabled:opacity-50">
        {busy ? "Saving..." : "Change Password"}
      </button>
      {owner ? <p className="mt-2 text-[12px] opacity-70">This is the main admin password — it is required for login and reset confirmation.</p> : null}
    </AdminCard>
  );
}

type Row = Awaited<ReturnType<typeof listAdminUsers>>[number];

function AddAdminModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [perms, setPerms] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const uOk = username.trim().length >= 6;
  const pOk = password.length >= 12;
  const st = strength(password);
  const all = perms.length === ADMIN_PERMISSIONS.length;
  const toggle = (k: string) => setPerms((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));
  const submit = async () => {
    setBusy(true);
    try {
      await createAdminUser({ data: { credential: adminPass(), username: username.trim(), password, permissions: perms } });
      toast.success("Admin added");
      onDone();
    } catch (e) { toast.error(err(e)); } finally { setBusy(false); }
  };
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-3">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-adm-panel p-5 text-adm-ink shadow-xl">
        <div className="flex items-center justify-between">
          <h3 className="text-[18px] font-bold">Add New Admin</h3>
          <button onClick={onClose} aria-label="off"><X className="h-5 w-5 opacity-60" /></button>
        </div>
        <div className="mt-4 rounded-xl border border-adm-amber/40 bg-adm-amber/10 p-3 text-[13px]">
          <p className="flex items-center gap-2 font-bold text-adm-amber"><AlertTriangle className="h-4 w-4" /> Important Requirements</p>
          <ul className="mt-1 list-disc pl-6 text-adm-amber">
            <li>Username must be <b>at least 6 characters</b> long</li>
            <li>Password must be <b>at least 12 characters</b> long</li>
            <li>Both fields will turn <span className="text-destructive">red</span> if requirements are not met</li>
          </ul>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block text-[13px] font-bold">
            Username * <span className="rounded bg-adm-border px-1.5 text-[11px]">{username.trim().length}/6</span>
            <input value={username} onChange={(e) => setUsername(e.target.value)} className={`${inputCls} mt-1 ${username && !uOk ? "border-destructive" : ""}`} />
            <span className="mt-1 block text-[11px] font-normal opacity-70">Minimum 6 characters required. This will be used for login.</span>
          </label>
          <label className="block text-[13px] font-bold">
            Password * <span className="rounded bg-adm-border px-1.5 text-[11px]">{password.length}/12</span>
            <div className="mt-1"><PassInput value={password} onChange={setPassword} bad={password.length > 0 && !pOk} /></div>
            <span className="mt-1 block text-[11px] font-normal opacity-70">Minimum 12 characters required. Password will be stored as a salted hash.</span>
          </label>
        </div>
        <div className="mt-3">
          <div className="flex justify-between text-[12px] font-bold"><span>Password Strength</span><span className="opacity-60">{st <= 2 ? "Weak" : st <= 3 ? "Medium" : "Strong"}</span></div>
          <div className="mt-1 h-1.5 w-full rounded-full bg-adm-border">
            <div className={`h-full rounded-full transition-all ${st <= 2 ? "bg-destructive" : st <= 3 ? "bg-adm-amber" : "bg-adm-green"}`} style={{ width: `${Math.max(st, password ? 1 : 0) * 20}%` }} />
          </div>
        </div>
        <p className="mt-4 text-[14px] font-bold">Permissions</p>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {ADMIN_PERMISSIONS.map((p) => (
            <label key={p.key} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-[13px] ${perms.includes(p.key) ? "border-adm-blue bg-adm-blue/10" : "border-adm-border"}`}>
              <input type="checkbox" checked={perms.includes(p.key)} onChange={() => toggle(p.key)} className="h-4 w-4" />
              {p.label}
            </label>
          ))}
        </div>
        <label className="mt-3 flex items-center gap-2 text-[13px]">
          <input type="checkbox" checked={all} onChange={() => setPerms(all ? [] : ADMIN_PERMISSIONS.map((p) => p.key))} className="h-4 w-4" />
          Select All Permissions
        </label>
        <div className="mt-5 flex justify-end gap-2">
          <button onClick={onClose} className="h-10 rounded-lg bg-adm-ink/70 px-5 font-bold text-background">Cancel</button>
          <button onClick={submit} disabled={!uOk || !pOk || busy} className="flex h-10 items-center gap-2 rounded-lg bg-adm-blue px-5 font-bold text-background disabled:opacity-50">
            <UserPlus className="h-4 w-4" /> {busy ? "..." : "Add Admin"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function AddAdminPage() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [editPerms, setEditPerms] = useState<string[]>([]);
  const [newPass, setNewPass] = useState("");
  const load = () => listAdminUsers({ data: { credential: adminPass() } }).then(setRows).catch((e) => { toast.error(err(e)); setRows([]); });
  useEffect(() => { void load(); }, []);
  const update = async (id: string, patch: { permissions?: string[]; active?: boolean; password?: string; remove?: boolean }) => {
    try {
      await updateAdminUser({ data: { credential: adminPass(), id, ...patch } });
      toast.success("has been saved");
      setEditing(null); setNewPass("");
      void load();
    } catch (e) { toast.error(err(e)); }
  };
  return (
    <AdminCard title="Admin List">
      <button onClick={() => setOpen(true)} className="flex h-10 items-center gap-2 rounded-lg bg-adm-blue px-4 font-bold text-background active:scale-95">
        <UserPlus className="h-4 w-4" /> Add Admin
      </button>
      {!rows ? <p className="mt-3">Loading...</p> : rows.length === 0 ? <p className="mt-3 opacity-70">No additional admins.</p> : (
        <div className="mt-3 space-y-2">
          {rows.map((r) => (
            <div key={r.id} className="rounded-xl border border-adm-border p-3">
              <div className="flex flex-wrap items-center gap-2">
                <b className="flex-1 text-[15px]">{r.username}</b>
                <button onClick={() => update(r.id, { active: !r.active })} className={`rounded-full px-3 py-1 text-[12px] font-bold text-background ${r.active ? "bg-adm-green" : "bg-adm-ink/50"}`}>
                  {r.active ? "Active" : "Disabled"}
                </button>
                <button onClick={() => { setEditing(editing === r.id ? null : r.id); setEditPerms(r.permissions); setNewPass(""); }} className="rounded-lg border border-adm-border px-3 py-1 text-[12px] font-bold">Edit</button>
                <button onClick={() => { if (window.confirm(`Delete ${r.username}?`)) void update(r.id, { remove: true }); }} aria-label="Delete" className="grid h-7 w-7 place-items-center rounded-lg bg-destructive text-background"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {r.permissions.map((p) => <span key={p} className="rounded bg-adm-blue/15 px-2 py-0.5 text-[11px] font-bold">{ADMIN_PERMISSIONS.find((x) => x.key === p)?.label ?? p}</span>)}
              </div>
              {editing === r.id ? (
                <div className="mt-3 border-t border-adm-border pt-3">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {ADMIN_PERMISSIONS.map((p) => (
                      <label key={p.key} className="flex items-center gap-2 text-[13px]">
                        <input type="checkbox" checked={editPerms.includes(p.key)} onChange={() => setEditPerms((x) => (x.includes(p.key) ? x.filter((y) => y !== p.key) : [...x, p.key]))} />
                        {p.label}
                      </label>
                    ))}
                  </div>
                  <div className="mt-3"><PassInput value={newPass} onChange={setNewPass} placeholder="New password (leave blank if not changing)" bad={newPass.length > 0 && newPass.length < 6} /></div>
                  <button onClick={() => update(r.id, { permissions: editPerms, ...(newPass ? { password: newPass } : {}) })} disabled={newPass.length > 0 && newPass.length < 6} className="mt-3 h-10 w-full rounded-lg bg-adm-green font-bold text-background disabled:opacity-50">Save</button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}
      {open ? <AddAdminModal onClose={() => setOpen(false)} onDone={() => { setOpen(false); void load(); }} /> : null}
    </AdminCard>
  );
}
