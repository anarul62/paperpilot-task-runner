import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "@/lib/i18n/toast";
import { markMyAppDownload } from "@/lib/app-download.functions";
import { getSiteConfig } from "@/lib/site.functions";
import { isInstalledApp, promptInstallResult } from "@/lib/pwa-install";
import { useQueryClient } from "@tanstack/react-query";
import { getCurrentAccount } from "@/lib/user-data";

/** Download starts are recorded once; browser instructions/cancelled prompts do not count. */
export function useAppDownload(onRecorded?: () => void) {
  const mark = useServerFn(markMyAppDownload);
  const configFn = useServerFn(getSiteConfig);
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);
  const record = async () => {
    if (!getCurrentAccount()) return;
    try {
      await mark();
      await queryClient.invalidateQueries({ queryKey: ["daily-rewards"] });
      onRecorded?.();
    } catch {
      toast.error("ডাউনলোড শুরু হয়েছে, কিন্তু কাজটি রেকর্ড করা যায়নি। আবার চেষ্টা করুন।");
    }
  };
  const download = async () => {
    if (pending) return;
    setPending(true);
    try {
      if (isInstalledApp()) {
        await record();
        return;
      }
      const install = await promptInstallResult();
      if (install === "accepted") {
        await record();
        return;
      }
      if (install === "dismissed") return;
      const config = await configFn();
      if (config.apkUrl) {
        await record();
        window.location.href = config.apkUrl;
      } else toast.info('ব্রাউজার মেনু থেকে "Add to Home Screen" চাপুন');
    } catch {
      toast.info('ব্রাউজার মেনু থেকে "Add to Home Screen" চাপুন');
    } finally {
      setPending(false);
    }
  };
  return { download, pending };
}
