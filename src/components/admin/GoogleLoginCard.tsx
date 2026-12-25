import { useEffect, useState } from "react";

import { toast } from "@/lib/i18n/toast";

import { AdminCard, admBtn, admInput } from "@/components/admin/AdminShell";
import { adminPass } from "@/lib/admin-data";
import { getGoogleLoginSettings, saveGoogleLoginSettings } from "@/lib/branding.functions";



export function GoogleLoginCard() {
  const [clientId, setClientId] = useState("");
  const [secret, setSecret] = useState("");
  const [hasSecret, setHasSecret] = useState(false);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [origin, setOrigin] = useState("https://yourdomain.com");
  useEffect(() => setOrigin(window.location.origin), []);

  useEffect(() => {
    void getGoogleLoginSettings({ data: { password: adminPass() } })
      .then((c) => {
        setClientId(c.clientId);
        setHasSecret(c.hasSecret);
      })
      .catch(() => undefined);
  }, []);

  const save = async (id: string, sec: string | undefined) => {
    setBusy(true);
    try {
      await saveGoogleLoginSettings({ data: { password: adminPass(), clientId: id, ...(sec !== undefined ? { secret: sec } : {}) } });
      if (sec) setHasSecret(true);
      setSecret("");
      toast.success(id ? "Google login saved" : "Google login disabled");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    }
    setBusy(false);
  };

  return (
    <AdminCard title="Google Login">
      <p className="text-[12px] opacity-80">
        Status: {clientId && hasSecret ? "✅ Enabled (own Google Client ID)" : "⚪ Not set"}
      </p>
      <label htmlFor="google-client-id" className="mt-3 block text-[12px] font-semibold">Google Client ID</label>
      <input
        id="google-client-id"
        value={clientId}
        onChange={(e) => setClientId(e.target.value)}
        placeholder="xxxxxx.apps.googleusercontent.com"
        className={`${admInput} mt-1`}
      />
      <label htmlFor="google-client-secret" className="mt-3 block text-[12px] font-semibold">Google Client Secret</label>
      <div className="mt-1 flex gap-2">
        <input
          type={show ? "text" : "password"}
          id="google-client-secret"
          value={secret}
          onChange={(e) => setSecret(e.target.value)}
          placeholder={hasSecret ? "•••••• Saved (enter new one to change)" : "GOCSPX-..."}
          className={admInput}
          autoComplete="off"
        />
        <button type="button" onClick={() => setShow((v) => !v)} className={`${admBtn} shrink-0 px-3`}>
          {show ? "Hide" : "Show"}
        </button>
      </div>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            if (!clientId.trim()) { toast.error("Enter Client ID"); return; }
            if (!hasSecret && !secret.trim()) { toast.error("Enter Client Secret"); return; }
            void save(clientId.trim(), secret.trim() || undefined);
          }}
          className={`${admBtn} flex-1 disabled:opacity-60`}
        >
          {busy ? "Saving..." : "SAVE GOOGLE LOGIN"}
        </button>
        <button type="button" disabled={busy} onClick={() => { setClientId(""); void save("", undefined); }} className={`${admBtn} disabled:opacity-60`}>
          turn off
        </button>
      </div>

      <details className="mt-4 rounded-md border border-current/20 p-3 text-[12px] leading-relaxed">
        <summary className="cursor-pointer font-bold">📘 Setup guide (check here if forgotten)</summary>
        <ol className="mt-2 list-decimal space-y-2 pl-4">
          <li><b>console.cloud.google.com</b> → Create a new Project at the top.</li>
          <li><b>APIs &amp; Services → OAuth consent screen</b> → User Type: <b>External</b> → Enter App name, support email → Enter your domain in Authorized domain → Save. Finally <b>Publish App</b> Click (otherwise only test users can log in).</li>
          <li><b>Credentials → Create Credentials → OAuth client ID</b> → Application type: <b>Web application</b>।</li>
          <li><b>Authorized JavaScript origins</b> - enter this: <code className="break-all font-mono">{origin}</code> (if www exists, add that separately as well).</li>
          <li><b>Authorized redirect URIs</b> - enter: <code className="break-all font-mono">{origin}</code></li>
          <li><b>Create</b> to get Client ID and Client Secret → paste into the two boxes above and <b>SAVE GOOGLE LOGIN</b> Click.</li>
          <li>Go to the login page and test by clicking the Google button. If moving to a new domain, add the new domain in steps 4-5.</li>
        </ol>
        <p className="mt-2 opacity-70">Never share Client Secret — it stays only on the server and is not visible to players.</p>
      </details>
    </AdminCard>
  );
}