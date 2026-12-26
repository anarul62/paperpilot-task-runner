import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { uploadWebsiteImage } from "@/lib/branding.functions";
import { authBackgroundSchema } from "@/lib/website-theme";
import { adminPass } from "@/lib/admin-data";
import authBg from "@/assets/auth-owner-background.png.asset.json";
import { admBtn, admInput } from "./AdminShell";

function readImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Image could not be read")));
    reader.addEventListener("error", () => reject(new Error("Image could not be read")));
    reader.readAsDataURL(file);
  });
}

export function AuthBackgroundEditor({ value, disabled, onChange }: { value: string; disabled: boolean; onChange: (url: string) => void }) {
  const upload = useServerFn(uploadWebsiteImage);
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const apply = () => {
    const parsed = authBackgroundSchema.safeParse((url ?? value).trim());
    if (!parsed.success) { setError("Use an HTTPS image URL."); return; }
    onChange(parsed.data); setUrl(null); setError("");
  };
  const pick = async (file: File) => {
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type) || file.size > 8 * 1024 * 1024) { setError("Choose PNG, JPG, WebP or GIF, up to 8 MB."); return; }
    setBusy(true); setError("");
    try { const result = await upload({ data: { password: adminPass(), dataUrl: await readImage(file) } }); onChange(result.url); setUrl(null); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "Upload failed"); }
    finally { setBusy(false); }
  };
  return <section className="space-y-3 rounded-xl border border-adm-border p-3">
    <h3 className="font-bold">Login & Register Background Image</h3>
    <p className="text-xs">Shared by login and registration. Independent of color presets. Preview first, then Save Changes.</p>
    <label className="block text-sm">Background image URL<input className={`${admInput} mt-1`} value={url ?? value} disabled={disabled || busy} onChange={(event) => setUrl(event.target.value)} placeholder="https://…" /></label>
    <div className="flex flex-wrap gap-2"><button type="button" className={admBtn} disabled={disabled || busy} onClick={apply}>Preview Image</button><button type="button" className={admBtn} disabled={disabled || busy} onClick={() => { onChange(""); setUrl(null); setError(""); }}>Reset Background Default</button></div>
    <label className="block text-sm">Upload background image<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={disabled || busy} className="mt-1 block w-full text-xs" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) pick(file).catch(() => setError("Upload failed")); }} /></label>
    {busy ? <p role="status">Uploading image…</p> : null}{error ? <p role="alert">{error}</p> : null}
    <img src={value || authBg.url} alt="Login and registration background preview" width={1079} height={1920} loading="lazy" className="h-40 w-24 rounded-lg object-cover" />
  </section>;
}