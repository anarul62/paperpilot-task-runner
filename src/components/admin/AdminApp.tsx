import { adminPass } from "@/lib/admin-data";
import { useEffect, useRef, useState } from "react";
import { toast } from "@/lib/i18n/toast";
import { UploadCloud } from "lucide-react";
import { AdminCard, admBtn, admInput } from "./AdminShell";
import { getSiteConfig, saveApkLink, uploadApkFile } from "@/lib/site.functions";

const MAX_MB = 50;

function readAsBase64(file: File, onProgress: (pct: number) => void) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("progress", (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 60));
    });
    reader.addEventListener("error", () => reject(new Error("Failed to read file")));
    reader.addEventListener("load", () => resolve(migrationText(reader.result)));
    reader.readAsDataURL(file);
  });
}

export function AdminApp() {
  const [apkUrl, setApkUrl] = useState("");
  const [version, setVersion] = useState("");
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getSiteConfig()
      .then((c) => {
        setApkUrl(c.apkUrl);
        setVersion(c.apkVersion);
      })
      .catch(() => undefined);
  }, []);

  const upload = async (file: File) => {
    if (file.size > MAX_MB * 1024 * 1024) {
      toast.error(`APK cannot exceed ${MAX_MB}MB`);
      return;
    }
    setBusy(true);
    setProgress(3);
    try {
      const base64 = await readAsBase64(file, setProgress);
      setProgress(70);
      const res = await uploadApkFile({ data: { password: adminPass(), base64, version } });
      setProgress(100);
      setApkUrl(res.apkUrl);
      toast.success("APK uploaded — everyone can download it");
    } catch (err) {
      setProgress(0);
      toast.error(err instanceof Error ? err.message : "Upload failed");
    }
    setBusy(false);
  };

  const save = async () => {
    setBusy(true);
    try {
      const res = await saveApkLink({
        data: { password: adminPass(), apk_url: apkUrl.trim(), apk_version: version.trim() },
      });
      setApkUrl(res.apkUrl);
      toast.success("has been saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save");
    }
    setBusy(false);
  };

  return (
    <AdminCard title="App Download (APK)">
      <div className="space-y-3">
        <input
          value={version}
          onChange={(e) => setVersion(e.target.value)}
          placeholder="Version (e.g. 1.0.4)"
          aria-label="APK version"
          className={admInput}
        />

        <input
          ref={fileRef}
          type="file"
          accept=".apk,application/vnd.android.package-archive"
          aria-label="APK File"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void upload(file);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
          className={`${admBtn} flex w-full items-center justify-center gap-2 disabled:opacity-60`}
        >
          <UploadCloud className="h-4 w-4" /> APK Upload
        </button>

        {progress > 0 ? (
          <div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-adm-red-dark">
              <div
                className="h-full rounded-full bg-adm-blue transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="mt-1 text-[13px] font-bold">{progress}%</p>
          </div>
        ) : null}

        <input
          value={apkUrl}
          onChange={(e) => setApkUrl(e.target.value)}
          placeholder="APK download link"
          aria-label="APK download link"
          className={admInput}
        />
        <button type="button" disabled={busy} onClick={save} className={`${admBtn} w-full disabled:opacity-60`}>
          Save
        </button>

        {apkUrl ? (
          <p className="text-[13px] opacity-90">
            Live link: <span className="font-bold">{apkUrl}</span>
          </p>
        ) : null}
      </div>
    </AdminCard>
  );
}



function migrationText(value: unknown): string { return typeof value === "string" ? value : typeof value === "number" || typeof value === "boolean" ? String(value) : ""; }
