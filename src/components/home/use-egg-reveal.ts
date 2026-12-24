import { useEffect, useState } from "react";

export const EGG_HIT_MS = 720;
export const EGG_HAMMER_MS = 900;
export const EGG_REVEAL_DELAY = 550;
export const EGG_REVEAL_STEP = 110;
export const EGG_PRIZE_DELAY = 1500;

export function eggRevealDuration(count: number) {
  return EGG_HAMMER_MS + EGG_REVEAL_DELAY + Math.max(0, count - 1) * EGG_REVEAL_STEP + EGG_PRIZE_DELAY;
}

/** Only the selected egg has a real award. Other eggs open without invented amounts. */
export function useEggReveal(active: boolean, selected: number | null, count: number, animated: boolean) {
  const [opened, setOpened] = useState<number[]>([]);
  const [hitting, setHitting] = useState(false);
  useEffect(() => {
    setOpened([]);
    setHitting(false);
    if (!active || selected === null) return;
    if (!animated) {
      setOpened(Array.from({ length: count }, (_, i) => i));
      return;
    }
    setHitting(true);
    const timers = [
      window.setTimeout(() => setOpened([selected]), EGG_HIT_MS),
      window.setTimeout(() => setHitting(false), EGG_HAMMER_MS),
    ];
    const rest = Array.from({ length: count }, (_, i) => i).filter((i) => i !== selected);
    rest.forEach((i, step) => timers.push(window.setTimeout(() => setOpened((current) => [...current, i]), EGG_HAMMER_MS + EGG_REVEAL_DELAY + step * EGG_REVEAL_STEP)));
    return () => timers.forEach(window.clearTimeout);
  }, [active, selected, count, animated]);
  return { opened, hitting };
}
