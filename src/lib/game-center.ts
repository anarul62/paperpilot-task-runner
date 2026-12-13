import { z } from "zod";

/** Built-in game categories; admins can add more custom ones in Admin → Games. */
export const BUILTIN_CATEGORIES = [
  { key: "hot", label: "Hot" },
  { key: "jili", label: "Slot" },
  { key: "pg", label: "Fish" },
  { key: "crash", label: "Crash" },
  { key: "pvc", label: "PVC" },
  { key: "sports", label: "Sports" },
  { key: "live_casino", label: "Live Casino" },
  { key: "superjackpot", label: "Super Jackpot" },
] as const;

export const categoryKeySchema = z
  .string()
  .min(1)
  .max(40)
  .regex(/^[a-z0-9_]+$/);

export const customCategorySchema = z.object({
  key: categoryKeySchema,
  label: z.string().trim().min(1).max(40),
});
export type CustomCategory = z.infer<typeof customCategorySchema>;

export function parseCustomCategories(raw: string): CustomCategory[] {
  try {
    const r = z.array(customCategorySchema).safeParse(JSON.parse(raw || "[]"));
    if (!r.success) return [];
    const builtin = new Set<string>(BUILTIN_CATEGORIES.map((c) => c.key));
    return r.data.filter((c) => !builtin.has(c.key));
  } catch {
    return [];
  }
}

/** Builds a safe key from a category name, e.g. "Table Games" -> "table_games". */
export function categoryKey(label: string) {
  return label.toLowerCase().trim().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);
}

export function allCategories(custom: CustomCategory[]) {
  return [...BUILTIN_CATEGORIES.map((c) => ({ key: c.key as string, label: c.label as string })), ...custom];
}
