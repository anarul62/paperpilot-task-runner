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
    <div role="dialog" aria-modal="true" aria-label="অ্যাপ ডাউনলোড" data-testid="install-app-sheet" className="fixed inset-0 z-[100] flex items-end bg-black/50">
      <div className="install-reference-sheet w-full rounded-t-2xl px-4 pb-6 pt-4">
        <div className="flex items-start gap-3">
          <img
            src={brand.icon}
            alt={`${brand.siteName} app`}
            width={128}
            height={128}
            className="h-[68px] w-[68px] shrink-0 rounded-xl object-cover"
          />
          <p className="flex-1 text-[17px] font-bold leading-tight text-[oklch(0.18_0.01_260)]">
            আমরা নতুনদের ফ্রি বেট এবং বোনাস আপডেটের জন্য এটিকে আপনার হোম স্ক্রিনে যুক্ত করতে চাই।
          </p>
          <button
            type="button"
            aria-label="বন্ধ করুন"
            onClick={() => setStep("none")}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[oklch(0.72_0.01_260)] text-white active:scale-90"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 border-t border-black/10 pt-4 text-center">
          <button
            type="button"
            onClick={() => setStep("none")}
            className="text-[20px] font-semibold text-[oklch(0.6_0.19_250)] underline active:scale-95"
          >
            ব্রাউজার ব্যবহার চালিয়ে যান
          </button>

          <div className="relative mt-4 grid grid-cols-2 gap-2">
            <span className="absolute -top-2 left-1/4 z-10 -translate-x-1/2 whitespace-nowrap rounded-t-lg bg-[oklch(0.62_0.22_28)] px-3 py-1 text-[13px] font-bold text-white">
              অধিক সুবিধা উপভোগ করুন!
            </span>
            <button
              type="button"
              onClick={() => { void download(); }} disabled={pending}
              className="mt-2 flex min-w-0 items-center justify-center gap-2 rounded-xl bg-[oklch(0.55_0.22_262)] py-4 text-[18px] font-bold text-white active:scale-95"
            >
              <svg viewBox="0 0 24 24" className="h-7 w-7 fill-current" aria-hidden="true">
                <path d="M6 8h12v9a2 2 0 0 1-2 2h-1v2a1 1 0 1 1-2 0v-2h-2v2a1 1 0 1 1-2 0v-2H8a2 2 0 0 1-2-2V8Zm-2 .5a1 1 0 0 1 2 0v6a1 1 0 1 1-2 0v-6Zm14 0a1 1 0 0 1 2 0v6a1 1 0 1 1-2 0v-6ZM8.5 7 7.6 5.5a.5.5 0 0 1 .85-.5L9.4 6.6A5.9 5.9 0 0 1 12 6c.94 0 1.82.2 2.6.6l.95-1.6a.5.5 0 0 1 .85.5L15.5 7H8.5Z" />
              </svg>
              APP
            </button>
            <button type="button" onClick={() => {
              setStep("none");
              if (!/Chrome\//.test(navigator.userAgent)) toast.info("Open this website in Chrome to continue.");
            }} className="mt-2 flex min-w-0 items-center justify-center gap-2 rounded-xl border border-[oklch(0.55_0.22_262)] px-2 py-4 text-[16px] font-semibold text-[oklch(0.55_0.22_262)] active:scale-95">Chrome-এ খুলুন</button>
          </div>
        </div>
      </div>
    </div>
  );
}
