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
export const rewardCriteriaSchema = z.object({
  reward_type: z.enum(["egg", "wheel", "envelope"]),
  eligible: z.boolean(),
  deposit: z.number().min(0),
  referrals: z.number().int().min(0),
  turnover: z.number().min(0),
  missing: z.array(z.enum(["deposit", "referrals", "turnover", "wallet"])),
  mode: z.enum(["all", "any"]),
});
export type TurnoverControl = z.infer<typeof turnoverControlSchema>;
export type RewardCriteria = z.infer<typeof rewardCriteriaSchema>;

export function turnoverProgress(required: number, completed: number): number {
  if (required <= 0) return 100;
  return Math.min(100, Math.max(0, completed / required * 100));
}