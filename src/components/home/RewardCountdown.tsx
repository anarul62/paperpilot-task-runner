import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { countdownParts, millisecondsUntilLocalMidnight } from "@/lib/reward-countdown";

export function RewardCountdown() {
  const [remaining, setRemaining] = useState<number | null>(null);

  useEffect(() => {
    const update = () => setRemaining(millisecondsUntilLocalMidnight(new Date()));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const [hours, minutes, seconds] = countdownParts(remaining ?? 0);
  const values = [hours, minutes, seconds];
  const labels = ["Hours", "Minutes", "Seconds"];

  return (
    <div data-testid="reward-countdown" role="timer" aria-label="Time left until the daily reward reset" className="mt-2 flex items-start justify-center gap-1.5 text-xs text-home-muted [&>span:first-of-type]:mt-3 [&>svg]:mt-2.5">
      <Clock className="h-6 w-6 text-home-gold" />
      <span className="mr-1">Time left</span>
      {values.map((value, index) => (
        <div key={labels[index]} className="flex items-start gap-1.5">
          <div className="flex flex-col items-center">
            <span data-testid={index === 2 ? "reward-countdown-seconds" : undefined} className="flex h-11 w-12 items-center justify-center rounded-md border border-home-gold/30 bg-background/70 text-2xl font-bold tabular-nums text-foreground">{remaining === null ? "--" : value}</span>
            <span className="mt-0.5 text-[10px] text-home-muted">{labels[index]}</span>
          </div>
          {index < 2 ? <span className="mt-2 text-xl font-bold text-home-muted">:</span> : null}
        </div>
      ))}
    </div>
  );
}
