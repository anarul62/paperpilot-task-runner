import catHot from "@/assets/em-cat-hot.png.asset.json";
import catJili from "@/assets/em-cat-slot.png.asset.json";
import catPg from "@/assets/em-cat-fish.png.asset.json";
import catCrash from "@/assets/em-cat-crash.png.asset.json";
import catSports from "@/assets/em-cat-slot.png.asset.json";
import catLive from "@/assets/em-cat-slot.png.asset.json";
import catPvc from "@/assets/em-cat-slot.png.asset.json";
import catJackpot from "@/assets/em-cat-hot.png.asset.json";

export const HOME_CATEGORY_KEYS = ["hot", "jili", "pg", "crash", "pvc", "sports", "live_casino", "superjackpot"] as const;
export type HomeCategoryKey = (typeof HOME_CATEGORY_KEYS)[number];

/** Admin overrides per category: custom image and/or disabled flag. */
export type CategorySettings = Record<string, { img?: string | undefined; off?: boolean | undefined } | undefined>;

export const HOME_CATEGORIES: { key: HomeCategoryKey; label: string; img: string }[] = [
  { key: "hot", label: "হট", img: catHot.url },
  { key: "jili", label: "স্লট", img: catJili.url },
  { key: "pg", label: "ফিশ", img: catPg.url },
  { key: "crash", label: "ক্র্যাশ", img: catCrash.url },
  { key: "pvc", label: "PVC", img: catPvc.url },
  { key: "sports", label: "Sports", img: catSports.url },
  { key: "live_casino", label: "Live Casino", img: catLive.url },
  { key: "superjackpot", label: "Super Jackpot", img: catJackpot.url },
];

/** Categories the home page shows, in order, with admin image overrides applied. */
export function resolveHomeCategories(settings: CategorySettings | undefined) {
  return HOME_CATEGORIES.filter((c) => !settings?.[c.key]?.off).map((c) => ({
    ...c,
    img: settings?.[c.key]?.img || c.img,
  }));
}
