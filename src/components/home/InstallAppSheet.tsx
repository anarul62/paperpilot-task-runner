import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useBranding } from "@/lib/branding";
import { isInstalledApp } from "@/lib/pwa-install";
import { useAppDownload } from "@/hooks/use-app-download";
import { toast } from "@/lib/i18n/toast";

type Step = "none" | "install";

export function InstallAppSheet({ deferred = false, request = 0 }: { deferred?: boolean; request?: number }) {
  const brand = useBranding();
  const [step, setStep] = useState<Step>("none");
  const { download, pending } = useAppDownload();

  useEffect(() => { if (request > 0) setStep("install"); }, [request]);

  useEffect(() => {
    if (deferred || isInstalledApp()) return;
    let show = true;
    try {
      show = window.sessionStorage.getItem("rdx_install") === "1" || window.sessionStorage.getItem("rdx_install_seen") !== "1";
      if (show) {
        window.sessionStorage.removeItem("rdx_install");
        window.sessionStorage.setItem("rdx_install_seen", "1");
      }
    } catch {
      /* ignore */
    }
    if (!show) return;
    // wait for the splash animation to finish before the 1.5s delay
    const splashVisible = Boolean(document.querySelector("[data-splash]"));
    const id = window.setTimeout(() => setStep("install"), splashVisible ? 4100 : 1500);
    return () => window.clearTimeout(id);
  }, [deferred]);

  if (step !== "install") return null;

  return (
    <div role="dialog" aria-modal="true" aria-label="অ্যাপ ডাউনলোড" data-testid="install-app-sheet" className="install-reference-overlay fixed inset-0 z-[100] flex items-end justify-center">
      <div className="install-reference-sheet">
        <div className="install-reference-header">
          <img
            src={brand.icon}
            alt={`${brand.siteName} app`}
            width={128}
            height={128}
            className="install-reference-icon"
          />
          <p className="install-reference-copy">
            আমরা নতুনদের ফ্রি বেট এবং বোনাস আপডেটের জন্য এটিকে আপনার হোম স্ক্রিনে যুক্ত করতে চাই।
          </p>
          <button
            type="button"
            aria-label="বন্ধ করুন"
            onClick={() => setStep("none")}
            className="install-reference-close active:scale-90"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        <div className="install-reference-actions">
          <button
            type="button"
            onClick={() => setStep("none")}
            className="install-reference-continue active:scale-95"
          >
            ব্রাউজার ব্যবহার চালিয়ে যান
          </button>

          <div className="install-reference-buttons">
            <span className="install-reference-benefit">
              অধিক সুবিধা উপভোগ করুন!
            </span>
            <button
              type="button"
              onClick={() => { void download(); }} disabled={pending}
              className="install-reference-button install-reference-app active:scale-95"
            >
              <svg viewBox="0 0 24 24" className="h-7 w-7 fill-current" aria-hidden="true">
                <path d="M6 8h12v9a2 2 0 0 1-2 2h-1v2a1 1 0 1 1-2 0v-2h-2v2a1 1 0 1 1-2 0v-2H8a2 2 0 0 1-2-2V8ZM3 9a1 1 0 0 1 2 0v6a1 1 0 1 1-2 0V9Zm16 0a1 1 0 0 1 2 0v6a1 1 0 1 1-2 0V9ZM6 7a6 6 0 0 1 2.3-4.7L7.5 1l.9-.5 1 1.3a6 6 0 0 1 5.2 0l1-1.3.9.5-.8 1.3A6 6 0 0 1 18 7H6Z" />
              </svg>
              APP
            </button>
            <button type="button" onClick={() => {
              setStep("none");
              if (!/Chrome\//.test(navigator.userAgent)) toast.info("Open this website in Chrome to continue.");
            }} className="install-reference-button install-reference-chrome active:scale-95">
              <svg viewBox="0 0 24 24" className="h-7 w-7 shrink-0 fill-current" aria-hidden="true"><path d="M6 8h12v9a2 2 0 0 1-2 2h-1v2a1 1 0 1 1-2 0v-2h-2v2a1 1 0 1 1-2 0v-2H8a2 2 0 0 1-2-2V8ZM3 9a1 1 0 0 1 2 0v6a1 1 0 1 1-2 0V9Zm16 0a1 1 0 0 1 2 0v6a1 1 0 1 1-2 0V9ZM6 7a6 6 0 0 1 2.3-4.7L7.5 1l.9-.5 1 1.3a6 6 0 0 1 5.2 0l1-1.3.9.5-.8 1.3A6 6 0 0 1 18 7H6Z" /></svg>
              <span>Chrome-এ খুলুন</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
