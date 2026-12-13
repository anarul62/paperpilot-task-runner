import { useEffect, useState } from "react";
import { DailyRewards } from "./DailyRewards";

/** Compatibility entry for the original manual red-envelope shortcut. */
export function RewardPopup({ openRequest = 0 }: { openRequest?: number }) {
  const [open, setOpen] = useState(false);
  useEffect(() => { if (openRequest > 0) setOpen(true); }, [openRequest]);
  return open ? <DailyRewards start="envelope" onClose={() => setOpen(false)} /> : null;
}
