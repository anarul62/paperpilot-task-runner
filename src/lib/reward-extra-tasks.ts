import { z } from "zod";
import type { RewardTask } from "./rewards";

export const EXTRA_TASK_REWARDS = ["egg", "envelope"] as const;
export const EXTRA_TASK_TYPES = ["deposit", "referral", "turnover"] as const;

const extraRewardTaskShape = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  reward_type: z.enum(EXTRA_TASK_REWARDS),
  task_type: z.enum(EXTRA_TASK_TYPES),
  target_value: z.number().positive().max(1_000_000),
  reward_amount: z.number().positive().max(1_000_000),
  referral_requirement: z.enum(["signup", "deposit"]),
  referral_min_deposit: z.number().min(0).max(1_000_000),
  title: z.string().trim().max(160),
  instructions: z.string().trim().max(2000),
  enabled: z.boolean(),
  expires_at: z.string().nullable().refine(
    (value) => !value || Number.isFinite(Date.parse(value)),
    "Invalid expiry",
  ),
  created_at: z.string(),
  updated_at: z.string(),
});

function validReferralDeposit(value: { task_type: "deposit" | "referral" | "turnover"; referral_requirement: "signup" | "deposit"; referral_min_deposit: number }): boolean {
  return value.task_type !== "referral" || value.referral_requirement !== "deposit" || value.referral_min_deposit > 0;
}

export const extraRewardTaskSchema = extraRewardTaskShape.refine(validReferralDeposit, {
  message: "A referred member's required deposit must be greater than zero",
  path: ["referral_min_deposit"],
});

export type ExtraRewardTask = z.infer<typeof extraRewardTaskSchema>;
export type AdminExtraRewardTask = ExtraRewardTask & { user_uid: string; username: string };

export const extraRewardTaskInputSchema = extraRewardTaskShape.pick({
  reward_type: true,
  task_type: true,
  target_value: true,
  reward_amount: true,
  referral_requirement: true,
  referral_min_deposit: true,
  title: true,
  instructions: true,
  enabled: true,
  expires_at: true,
}).extend({ uid: z.string().trim().min(1).max(80) }).refine(validReferralDeposit, {
  message: "A referred member's required deposit must be greater than zero",
  path: ["referral_min_deposit"],
});
export type ExtraRewardTaskInput = z.infer<typeof extraRewardTaskInputSchema>;

export function extraTaskTerms(assignment: ExtraRewardTask, session: RewardTask | undefined) {
  if (!session || session.custom_task_id !== assignment.id) return assignment;
  return { ...assignment, task_type: session.task_type, target_value: session.target_value,
    reward_amount: session.fixed_reward, referral_requirement: session.referral_requirement,
    referral_min_deposit: session.referral_min_deposit };
}

export function extraTaskTargetLabel(taskType: ExtraRewardTask["task_type"]): string {
  if (taskType === "deposit") return "Required completed deposit (৳)";
  if (taskType === "referral") return "Required referred members";
  return "Required verified turnover (৳)";
}

export function extraTaskProgressPercent(progress: number, target: number): number {
  if (target <= 0) return 0;
  return Math.min(100, Math.max(0, (progress / target) * 100));
}
