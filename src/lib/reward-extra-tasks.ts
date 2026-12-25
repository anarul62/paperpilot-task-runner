import { MEMBER_UID_PATTERN } from "./member-uid";
import { z } from "zod";
import type { RewardTask } from "./rewards";

export const EXTRA_TASK_REWARDS = ["egg", "wheel", "envelope"] as const;
export const EXTRA_TASK_TYPES = ["deposit", "referral", "turnover", "bet", "category_bet", "app_download", "custom", "free", "provider_bet", "rounds", "login_streak", "first_deposit", "social"] as const;
export type ExtraTaskType = (typeof EXTRA_TASK_TYPES)[number];

/** The channels an administrator picks from; "valid_referral" is a referral whose member must deposit. */
export const TASK_CHANNELS = [
  { id: "deposit", label: "Deposit" },
  { id: "referral", label: "Refer" },
  { id: "valid_referral", label: "Valid Refer & Deposit" },
  { id: "bet", label: "Bet Complete" },
  { id: "category_bet", label: "Game Category Bet" },
  { id: "turnover", label: "Turnover" },
  { id: "provider_bet", label: "Provider Bet" },
  { id: "rounds", label: "Verified Bet Count" },
  { id: "login_streak", label: "Daily Login Streak" },
  { id: "first_deposit", label: "First Deposit" },
  { id: "social", label: "Social Channel Join (admin approval)" },
  { id: "app_download", label: "App Download (one time)" },
  { id: "custom", label: "Custom (admin approval)" },
  { id: "free", label: "Free" },
] as const;
export type TaskChannel = (typeof TASK_CHANNELS)[number]["id"];
const REFERRAL_DEPOSIT = "deposit";
const REFERRAL_SIGNUP = "signup";
const FIXED_TARGET_TYPES: readonly string[] = ["app_download", "custom", "free", "social"];

export function isTaskChannel(value: string): value is TaskChannel {
  return TASK_CHANNELS.some((channel) => channel.id === value);
}
export function channelOf(task: { task_type: ExtraTaskType; referral_requirement: "signup" | "deposit" }): TaskChannel {
  if (task.task_type === "referral") return task.referral_requirement === "deposit" ? "valid_referral" : "referral";
  return task.task_type;
}
/** Fields a channel choice fixes; amounts the administrator typed are kept where the channel uses them. */
export function channelFields(channel: TaskChannel, current: { target_value: number; referral_min_deposit: number }) {
  const task_type: ExtraTaskType = channel === "valid_referral" ? "referral" : channel;
  const referral_requirement: "deposit" | "signup" = channel === "valid_referral" ? REFERRAL_DEPOSIT : REFERRAL_SIGNUP;
  return {
    task_type,
    referral_requirement,
    referral_min_deposit: channel === "valid_referral" ? Math.max(current.referral_min_deposit, 1) : 0,
    target_value: FIXED_TARGET_TYPES.includes(task_type) ? 1 : current.target_value,
  };
}
export function hasFixedTarget(taskType: string): boolean {
  return FIXED_TARGET_TYPES.includes(taskType);
}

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
  game_category: z.string().trim().max(80).regex(/^[a-z0-9_-]*$/).default(""),
  game_provider: z.string().trim().max(80).default(""),
  deposit_channel: z.string().trim().max(80).default(""),
  task_url: z.string().trim().max(500).refine((value) => value === "" || /^https:\/\//i.test(value), "Task links must use HTTPS").default(""),
  repeat_mode: z.enum(["once", "daily"]).default("daily"),
  expires_at: z.string().nullable().refine(
    (value) => !value || Number.isFinite(Date.parse(value)),
    "Invalid expiry",
  ),
  created_at: z.string(),
  updated_at: z.string(),
});

function validReferralDeposit(value: { task_type: string; referral_requirement: "signup" | "deposit"; referral_min_deposit: number }): boolean {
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
  game_category: true,
  task_url: true,
  repeat_mode: true,
  game_provider: true,
  deposit_channel: true,
}).extend({ id: z.string().uuid().optional(), uid: z.string().trim().regex(MEMBER_UID_PATTERN, "Member UID is a 5 to 9 digit number") }).refine(validReferralDeposit, {
  message: "A referred member's required deposit must be greater than zero",
  path: ["referral_min_deposit"],
}).refine((value) => value.task_type !== "category_bet" || value.game_category !== "", {
  message: "Choose the game category for this task",
  path: ["game_category"],
}).refine((value) => value.task_type !== "provider_bet" || value.game_provider !== "", {
  message: "Choose the provider for this task",
  path: ["game_provider"],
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
  if (taskType === "rounds") return "Required verified bets";
  if (taskType === "login_streak") return "Required consecutive login days";
  if (taskType === "first_deposit") return "Required first deposit amount (৳)";
  if (taskType === "bet" || taskType === "category_bet" || taskType === "provider_bet") return "Required verified bet amount (৳)";
  return "Required verified turnover (৳)";
}

export function extraTaskProgressPercent(progress: number, target: number): number {
  if (target <= 0) return 0;
  return Math.min(100, Math.max(0, (progress / target) * 100));
}
