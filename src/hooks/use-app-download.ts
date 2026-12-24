import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { markMyAppDownload } from "@/lib/app-download.functions";
import { getSiteConfig } from "@/lib/site.functions";
import { promptInstall } from "@/lib/pwa-install";

/** Starts the app download and records it once for the signed-in member. */
export function useAppDownload(onRecorded: () => void) {
  const mark = useServerFn(markMyAppDownload);
  const [pending, setPending] = useState(false);
  const download = async () => {
    if (pending) return;
    setPending(true);
    try {
      await mark();
      onRecorded();
    } catch {
      toast.error("ডাউনলোড রেকর্ড করা যায়নি। সাইন ইন করে আবার চেষ্টা করুন।");
      setPending(false);
      return;
    }
    try {
      if (await promptInstall()) return;
      const config = await getSiteConfig();
      if (config.apkUrl) window.location.href = config.apkUrl;
      else toast.info("ব্রাউজার মেনু থেকে \"Add to Home Screen\" চাপুন");
    } catch {
      toast.info("ব্রাউজার মেনু থেকে \"Add to Home Screen\" চাপুন");
    } finally {
      setPending(false);
    }
  };
  return { download, pending };
}
