import { z } from "zod";

export const turnoverSettingsSchema = z.object({
  enabled: z.boolean(),
  deposit_multiplier: z.number().min(0).max(1000),
  withdrawal_lock: z.boolean(),
});
export const contributionSchema = z.object({
  category: z.string().trim().min(1).max(80).regex(/^[a-z0-9_-]+$/),
  percentage: z.number().min(0).max(100),
});
export const turnoverControlSchema = z.object({
  settings: turnoverSettingsSchema,
  contributions: z.array(contributionSchema).min(1).max(50).refine(
    (rows) => new Set(rows.map((row) => row.category)).size === rows.length,
    "Duplicate game categories are not allowed",
  ),
});
export const turnoverSummarySchema = z.object({
  required: z.number().min(0),
  completed: z.number().min(0),
  remaining: z.number().min(0),
  open_count: z.number().int().min(0),
});
export const REWARD_REQUIREMENT_KEYS = ["deposit", "app_download", "referrals", "valid_referrals", "turnover", "bet", "wallet", "category_bet", "provider_bet", "rounds", "login_streak", "first_deposit", "social", "custom", "free"] as const;
export const rewardRequirementSchema = z.object({
  key: z.enum(REWARD_REQUIREMENT_KEYS),
  done: z.boolean(),
  target: z.number().min(0),
  progress: z.number().min(0),
  amount: z.number().min(0).default(0),
  rule_key: z.string().default(""),
  title: z.string().nullish().transform((value) => value ?? ""),
  url: z.string().nullish().transform((value) => value ?? ""),
});
export type RewardRequirement = z.infer<typeof rewardRequirementSchema>;
export const rewardCriteriaSchema = z.object({
  reward_type: z.enum(["egg", "wheel", "envelope"]),
  eligible: z.boolean(),
  deposit: z.number().min(0),
  referrals: z.number().int().min(0),
  turnover: z.number().min(0),
  bet: z.number().min(0).default(0),
  app_download: z.boolean().default(false),
  missing: z.array(z.enum(["deposit", "referrals", "turnover", "wallet", "bet", "app_download", "advanced"])),
  mode: z.enum(["all", "any"]),
  period: z.enum(["daily", "lifetime"]).default("daily"),
  personal_task: z.boolean().default(false),
  requirements: z.array(rewardRequirementSchema).default([]),
});
export type TurnoverControl = z.infer<typeof turnoverControlSchema>;
export type RewardCriteria = z.infer<typeof rewardCriteriaSchema>;

export function turnoverProgress(required: number, completed: number): number {
  if (required <= 0) return 100;
  return Math.min(100, Math.max(0, completed / required * 100));
}

/** Overall popup percentage: every rule must finish in "all" mode, the best single rule in "any" mode. */
export function requirementsPercent(rows: Pick<RewardRequirement, "done" | "target" | "progress">[], mode: "all" | "any"): number {
  if (!rows.length) return 100;
  const parts = rows.map((row) => row.done ? 100 : turnoverProgress(row.target, row.progress));
  if (mode === "any") return Math.max(...parts);
  return parts.reduce((sum, part) => sum + part, 0) / parts.length;
}
