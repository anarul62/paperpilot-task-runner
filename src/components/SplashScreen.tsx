import { useEffect, useState } from "react";

import { useBranding } from "@/lib/branding";

const KEY = "rdx_splash_seen";

/**
 * Static intro: one full-screen image shows for one second, then the site opens.
 */
export function SplashScreen() {
  const brand = useBranding();
  const [show, setShow] = useState(false);
  const isAdminRoute = false;
  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(KEY) !== '1') { setShow(true); window.sessionStorage.setItem(KEY, '1'); }
    } catch { /* The site remains accessible when storage is unavailable. */ }
  }, []);

  // Keep the static image visible for one second, with no animation.
  useEffect(() => {
    if (!show || isAdminRoute) return;
    const timer = window.setTimeout(() => setShow(false), 1000);
    return () => window.clearTimeout(timer);
  }, [show, isAdminRoute]);

  if (!show) return null;

  return (
    <div data-splash="" aria-hidden="true" className="fixed inset-0 z-[200] bg-background">
      <img src={brand.splash} alt="" className="h-full w-full object-cover" />
    </div>
  );
}
