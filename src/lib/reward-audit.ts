import { z } from "zod";

export const rewardAuditFilterSchema = z.object({
  before: z.number().int().positive().nullable().default(null),
  action: z.string().trim().max(100).default(""),
  type: z.enum(["", "egg", "wheel", "envelope"]).default(""),
});
export const rewardAuditRowSchema = z.object({
  id: z.number().int().positive(),
  actor: z.string(),
  action: z.string(),
  reward_type: z.string().nullable(),
  created_at: z.string(),
  details: z.unknown(),
});
export type RewardAuditFilters = z.infer<typeof rewardAuditFilterSchema>;
export type RewardAuditRow = z.infer<typeof rewardAuditRowSchema>;

const visibleFields = new Set([
  "session_id", "task_id", "member_uid", "task_type", "target_value",
  "reward_amount", "enabled", "status", "claim_id", "transaction_id",
  "user_uid", "reward_type", "deposit_multiplier", "withdrawal_lock",
]);

/** Only known operational fields leave the server, never arbitrary settings. */
export function safeAuditDetails(input: unknown): Record<string, string | number | boolean> {
  const parsed = z.record(z.string(), z.unknown()).safeParse(input);
  if (!parsed.success) return {};
  const details: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(parsed.data)) {
    if (visibleFields.has(key) && (typeof value === "string" || typeof value === "number" || typeof value === "boolean")) {
      details[key] = value;
    }
  }
  return details;
}