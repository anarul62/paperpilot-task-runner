import { useEffect, useState } from "react";
import { toast } from "@/lib/i18n/toast";
import { Plus, Save, Trash2, ExternalLink } from "lucide-react";
import { adminPass } from "@/lib/admin-data";
import { AdminCard, admBtn, admInput } from "./AdminShell";
import { getGscSettings, saveGscSettings } from "@/lib/gsc.functions";

type F = { name: string; content: string };

/** Google Search Console setup: verification meta tags, verification files, sitemap/robots domain. */
export function AdminGscSetup() {
  const [metaTags, setMetaTags] = useState("");
  const [domain, setDomain] = useState("");
  const [files, setFiles] = useState<F[]>([]);
  const [busy, setBusy] = useState(false);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
    getGscSettings({ data: { password: adminPass() } })
      .then((s) => {
        setMetaTags(s.metaTags);
        setDomain(s.domain);
        setFiles(s.files);
      })
      .catch(() => toast.error("Search Console settings failed to load"));
  }, []);

  const base = domain.trim() ? (/^https?:\/\//.test(domain.trim()) ? domain.trim() : `https://${domain.trim()}`).replace(/\/+$/, "") : origin;

  const save = async () => {
    setBusy(true);
    try {
      await saveGscSettings({
        data: { password: adminPass(), metaTags, domain, files: files.filter((f) => f.name.trim()) },
      });
      toast.success("Google Search Console settings saved");
    } catch (e) {
      const msg = (parseMigrationValue0(e)).message;
      toast.error(msg.includes("google123") || msg.includes("Use") ? msg : "Not saved — check file name (e.g. google123abc.html)");
    }
    setBusy(false);
  };

  const onUpload = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 20000) {
      toast.error("File is too large");
      return;
    }
    const content = await file.text();
    setFiles((l) => [...l.filter((x) => x.name !== file.name), { name: file.name, content }]);
    toast.success(`${file.name} added — Click Save`);
  };

  const links = [
    { label: "sitemap.xml", url: `${base}/sitemap.xml` },
    { label: "robots.txt", url: `${base}/robots.txt` },
    ...files.filter((f) => f.name).map((f) => ({ label: f.name, url: `${base}/${f.name}` })),
  ];

  return (
    <AdminCard title="Google Search Console Setup">
      <div className="space-y-5 text-[14px]">
        <ol className="list-decimal space-y-1 pl-5 text-[13px] opacity-80">
          <li>Enter your domain under "URL prefix" property in Search Console.</li>
          <li>HTML tag method: Paste the full meta tag below. Or HTML file method: Upload Google’s file.</li>
          <li>Click Save, then click Verify in Google after 1 minute.</li>
          <li>Once verified, go to Sitemaps <b>sitemap.xml</b> Submit.</li>
        </ol>

        <label className="block">
          <span className="font-semibold">Website domain (for sitemap / robots)</span>
          <input className={admInput} placeholder="example.com (leave blank for current domain)" value={domain} onChange={(e) => setDomain(e.target.value)} />
        </label>

        <label className="block">
          <span className="font-semibold">Google verification meta tags (one per line)</span>
          <textarea
            className={`${admInput} min-h-[90px] font-mono text-[12px]`}
            placeholder={'<meta name="google-site-verification" content="ABC123..." />'}
            value={metaTags}
            onChange={(e) => setMetaTags(e.target.value)}
          />
        </label>

        <div>
          <span className="font-semibold">Verification files (google….html / .xml / .txt)</span>
          <div className="mt-2 space-y-2">
            {files.map((f, i) => (
              <div key={i} className="flex flex-wrap gap-2 md:flex-nowrap">
                <input
                  className={admInput}
                  placeholder="google123abc.html"
                  value={f.name}
                  onChange={(e) => setFiles((l) => l.map((x, j) => (j === i ? { ...x, name: e.target.value.trim() } : x)))}
                />
                <input
                  className={`${admInput} font-mono text-[12px]`}
                  placeholder="google-site-verification: google123abc.html"
                  value={f.content}
                  onChange={(e) => setFiles((l) => l.map((x, j) => (j === i ? { ...x, content: e.target.value } : x)))}
                />
                <button type="button" aria-label="Delete file" className={`${admBtn} inline-flex items-center gap-1`} onClick={() => setFiles((l) => l.filter((_, j) => j !== i))}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              <button type="button" className={`${admBtn} inline-flex items-center gap-1`} onClick={() => setFiles((l) => [...l, { name: "", content: "" }])}>
                <Plus className="h-4 w-4" /> Add file
              </button>
              <label className={`${admBtn} cursor-pointer`}>
                Upload file
                <input type="file" accept=".html,.xml,.txt" className="hidden" onChange={(e) => void onUpload(e.target.files?.[0])} />
              </label>
            </div>
          </div>
        </div>

        <button type="button" className={`${admBtn} inline-flex items-center gap-1`} disabled={busy} onClick={save}>
          <Save className="h-4 w-4" /> {busy ? "Saving…" : "Save Search Console"}
        </button>

        <div>
          <span className="font-semibold">Live links (submit these to Google)</span>
          <ul className="mt-1 space-y-1">
            {links.map((l) => (
              <li key={l.label} className="flex items-center gap-2 break-all">
                <a href={l.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">
                  {l.url} <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <button type="button" className="text-[12px] underline" onClick={() => void navigator.clipboard.writeText(l.url).then(() => toast.success("Copied"))}>
                  Copy
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </AdminCard>
  );
}

function parseMigrationValue0(input: unknown): Error {
  
  if (!migrationScoped4(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }

function migrationScoped4(value: unknown): value is Error { return (migrationRecord(value) && typeof value["name"] === "string" && typeof value["message"] === "string" && (value["stack"] === undefined || typeof value["stack"] === "string") && (value["cause"] === undefined || true)); }
