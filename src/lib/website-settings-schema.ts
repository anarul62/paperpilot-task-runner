import { z } from "zod";
import { HOME_CATEGORY_KEYS } from "./home-categories";

export const websiteImageUrl = z.string().max(400).refine(
  (value) => value === "" || value.startsWith("/api/public/branding/") || /^https:\/\//i.test(value),
  "সঠিক ছবির লিংক দিন",
);

// Only changed categories are stored; untouched categories use their artwork.
export const websiteCategoryOverrides = z.partialRecord(
  z.enum(HOME_CATEGORY_KEYS),
  z.object({ img: websiteImageUrl.optional(), off: z.boolean().optional() }),
);