import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { useBranding } from "@/lib/branding";
import { getSiteConfig } from "@/lib/site.functions";
import { isInstalledApp, promptInstall } from "@/lib/pwa-install";

type Step = "none" | "install";

export function InstallAppSheet({ deferred = false }: { deferred?: boolean }) {
  const brand = useBranding();
  const [step, setStep] = useState<Step>("none");
  const [apkUrl, setApkUrl] = useState("");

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

  useEffect(() => {
    if (step !== "install") return;
    getSiteConfig()
      .then((c) => setApkUrl(c.apkUrl))
      .catch(() => undefined);
  }, [step]);

  if (step !== "install") return null;

  const download = () => {
    void (async () => {
      if (await promptInstall()) return;
      if (apkUrl) {
        window.location.href = apkUrl;
        return;
      }
      toast.info("ব্রাউজার মেনু থেকে \"Add to Home Screen\" চাপুন");
    })();
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="অ্যাপ ডাউনলোড" data-testid="install-app-sheet" className="fixed inset-0 z-[100] flex items-end bg-black/50">
      <div className="w-full bg-[oklch(0.97_0.005_255)] px-4 pb-6 pt-4 shadow-[0_-10px_30px_-10px_rgba(0,0,0,0.6)]">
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

          <div className="relative mt-4">
            <span className="absolute -top-3 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-[oklch(0.62_0.22_28)] px-3 py-1 text-[13px] font-bold text-white">
              অধিক সুবিধা উপভোগ করুন!
            </span>
            <button
              type="button"
              onClick={download}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-[oklch(0.55_0.22_262)] py-4 text-[20px] font-bold text-white active:scale-95"
            >
              <svg viewBox="0 0 24 24" className="h-7 w-7 fill-current" aria-hidden="true">
                <path d="M6 8h12v9a2 2 0 0 1-2 2h-1v2a1 1 0 1 1-2 0v-2h-2v2a1 1 0 1 1-2 0v-2H8a2 2 0 0 1-2-2V8Zm-2 .5a1 1 0 0 1 2 0v6a1 1 0 1 1-2 0v-6Zm14 0a1 1 0 0 1 2 0v6a1 1 0 1 1-2 0v-6ZM8.5 7 7.6 5.5a.5.5 0 0 1 .85-.5L9.4 6.6A5.9 5.9 0 0 1 12 6c.94 0 1.82.2 2.6.6l.95-1.6a.5.5 0 0 1 .85.5L15.5 7H8.5Z" />
              </svg>
              APP
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
