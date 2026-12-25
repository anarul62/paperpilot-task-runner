import { useEffect, useState } from "react";
import { countdownParts } from "@/lib/reward-countdown";

export function RewardTaskCountdown({ expiresAt }: { expiresAt: string | undefined }) {
  const [remaining, setRemaining] = useState<number | null>(null);
  useEffect(() => {
    if (!expiresAt) { setRemaining(null); return; }
    const end = new Date(expiresAt).getTime();
    const update = () => setRemaining(Math.max(0, end - Date.now()));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [expiresAt]);
  if (remaining === null) return null;
  const [hours, minutes, seconds] = countdownParts(remaining);
  return <p role="timer" aria-label="Task time remaining" className="mt-3 text-center text-xs font-bold text-home-gold">{remaining === 0 ? "কাজের সময় শেষ হয়েছে" : `কাজের সময় বাকি ${hours}:${minutes}:${seconds}`}</p>;
}
