import eggTab from "@/assets/v81-rewards-golden-eggs.gif.asset.json";
import wheelTab from "@/assets/v81-rw-wheel-tab.gif.asset.json";
import envelopeTab from "@/assets/v81-rewards-envelope-tab.gif.asset.json";

export type DailyGame = "egg" | "wheel" | "envelope";
export const DAILY_REWARD_TABS: { id: DailyGame; icon: string; label: string; title: string }[] = [
  { id: "egg", icon: eggTab.url, label: "Golden eggs", title: "Log in daily to smash golden eggs" },
  { id: "wheel", icon: wheelTab.url, label: "Prize wheel", title: "Spin the prize wheel every day" },
  { id: "envelope", icon: envelopeTab.url, label: "Red envelope", title: "Daily login red envelope" },
];
