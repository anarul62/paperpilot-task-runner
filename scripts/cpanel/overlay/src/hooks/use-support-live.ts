import { useEffect } from "react";

/** Asks the website for new messages on a short timer and whenever the window is focused again. */
export function useSupportLive(refresh: () => void, enabled: boolean, admin = false) {
  useEffect(() => {
    if (!enabled) return;
    const visible = () => { if (document.visibilityState === "visible") refresh(); };
    const timer = setInterval(visible, admin ? 3000 : 5000);
    window.addEventListener("focus", visible);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", visible);
    };
  }, [refresh, enabled, admin]);
}
