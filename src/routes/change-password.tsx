import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronLeft, Eye, EyeOff } from "lucide-react";
import { toast } from "@/lib/i18n/toast";
import { supabase } from "@/integrations/supabase/client";


export const Route = createFileRoute("/change-password")({
  component: ChangePasswordPage,
  head: () => ({
    meta: [
      { title: "Change Login Password" },
      { name: "description", content: "Change your account login password securely." },
      { property: "og:title", content: "Change Login Password" },
      { property: "og:description", content: "Change your account login password securely." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [show, setShow] = useState(false);
  return (
    <label className="block">
      <span className="mb-1 block text-[14px] font-semibold">{label}</span>
      <div className="flex items-center rounded-xl border border-dep-border bg-dep-bg px-3">
        <input
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          maxLength={80}
          className="h-11 flex-1 bg-transparent text-[15px] outline-none"
        />
        <button type="button" onClick={() => setShow((s) => !s)} className="text-dep-muted" aria-label="toggle">
          {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
        </button>
      </div>
    </label>
  );
}

function ChangePasswordPage() {
  const navigate = useNavigate();
  const [oldP, setOldP] = useState("");
  const [newP, setNewP] = useState("");
  const [conf, setConf] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const { data } = await supabase.auth.getUser();
    const acc = data.user;
    if (!acc) {
      toast.error("Please log in first");
      return;
    }
    
    if (newP.length < 6) return void toast.error("New password must be at least 6 characters");
    if (newP !== conf) return void toast.error("Confirm password does not match");
    if (newP === oldP) return void toast.error("New password must differ from old password");
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newP, ...(oldP ? { currentPassword: oldP } : {}) });
      if (error) throw error;
      toast.success("Password changed successfully");
      navigate({ to: "/security-center" }).catch(() => undefined);
    } catch {
      toast.error("Could not change password, try again");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-dep-bg pb-16 text-dep-text">
      <header className="flex items-center gap-2 bg-rec-head px-3 py-3">
        <button type="button" aria-label="back" onClick={() => navigate({ to: "/security-center" })} className="text-rec-gold">
          <ChevronLeft className="h-6 w-6" strokeWidth={3} />
        </button>
        <h1 className="flex-1 text-center text-[17px] font-bold text-rec-gold">Change login password</h1>
        <span className="w-6" />
      </header>
      <div className="mx-auto w-full max-w-md space-y-4 px-3 pt-4">
        <div className="space-y-4 rounded-2xl bg-dep-card p-4">
          <Field label="Old password" value={oldP} onChange={setOldP} />
          <Field label="New password" value={newP} onChange={setNewP} />
          <Field label="Confirm password" value={conf} onChange={setConf} />
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={submit}
          className="h-12 w-full rounded-full bg-rec-gold text-[16px] font-bold text-rec-head disabled:opacity-60"
        >
          {busy ? "Saving..." : "Confirm"}
        </button>
      </div>
    </div>
  );
}
