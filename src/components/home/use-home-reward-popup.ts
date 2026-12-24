import { useEffect, useState } from "react";
import { getCurrentAccount } from "@/lib/user-data";

/** Presentation-only trigger: never determines eligibility or wallet credit. */
export function useHomeRewardPopup(onOpen: (game: "envelope") => void) {
  const [checking, setChecking] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const account = getCurrentAccount();
      if (account) {
        let show = false;
        try {
          const key = `reward_popup_seen_${account.uid}`;
          show = window.sessionStorage.getItem("reward_popup_requested") === "1" || window.sessionStorage.getItem(key) !== "1";
          window.sessionStorage.removeItem("reward_popup_requested");
          window.sessionStorage.setItem(key, "1");
        } catch { /* Manual reward shortcuts remain available. */ }
        if (show) onOpen("envelope");
      }
      setChecking(false);
    }, 700);
    return () => window.clearTimeout(timer);
  }, [onOpen]);
  return checking;
}
