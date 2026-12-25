import { z } from "zod";
import { advancedRulesSchema } from "./advanced-reward-rules";

export const REWARD_TYPES = ["egg", "wheel", "envelope"] as const;
export type RewardType = (typeof REWARD_TYPES)[number];
export function isRewardType(value: string): value is RewardType {
  return value === "egg" || value === "wheel" || value === "envelope";
}
export const REWARD_LABELS: Record<RewardType, string> = {
  egg: "Golden Egg",
  wheel: "Lucky Wheel",
  envelope: "Red Envelope",
};

const rewardTypeSchema = z.enum(REWARD_TYPES);
const safeTaskUrl = z.string().trim().max(500).refine(
  (value) => value === "" || /^https:\/\//i.test(value),
  "Task links must use HTTPS",
);

export const rewardSettingsSchema = z.object({
  reward_type: rewardTypeSchema,
  enabled: z.boolean(),
  min_reward: z.number().min(0).max(1_000_000),
  max_reward: z.number().min(0).max(1_000_000),
  individual_reward: z.number().min(0).max(1_000_000),
  winning_probability: z.number().min(0).max(100),
  daily_claim_limit: z.number().int().min(1).max(100),
  eligibility: z.enum(["all", "depositors", "wallet_linked"]),
  require_deposit: z.boolean().default(true),
  minimum_deposit: z.number().min(0).max(1_000_000).default(0),
  minimum_referrals: z.number().int().min(0).max(100_000).default(0),
  require_depositor_referrals: z.boolean().default(false),
  referral_minimum_deposit: z.number().min(0).max(1_000_000).default(0),
  minimum_turnover: z.number().min(0).max(1_000_000).default(0),
  criteria_mode: z.enum(["all", "any"]).default("all"),
  criteria_period: z.enum(["daily", "lifetime"]).default("daily"),
  require_app_download: z.boolean().default(false),
  minimum_bet: z.number().min(0).max(1_000_000).default(0),
  advanced_rules: advancedRulesSchema.default([]),
  claim_repeat_mode: z.enum(["daily", "once"]).default("daily"),
  personal_task_override: z.boolean().default(false),
  bonus_turnover_multiplier: z.number().min(0).max(1000).default(0),
  cooldown_seconds: z.number().int().min(0).max(86_400),
  expires_at: z.string().max(40).nullable().refine(
    (value) => !value || Number.isFinite(Date.parse(value)),
    "Invalid expiry",
  ),
  animation_enabled: z.boolean(),
  task_required: z.boolean(),
  task_title: z.string().trim().max(160),
  task_description: z.string().trim().max(1000),
  task_instructions: z.string().trim().max(2000),
  task_url: safeTaskUrl,
  task_type: z.enum(["link", "deposit", "other"]),
  verification_method: z.enum(["manual_review", "verified_deposit"]),
  task_enabled: z.boolean(),
  task_expiry_minutes: z.number().int().min(1).max(10_080),
  daily_task_limit: z.number().int().min(1).max(100),
  egg_count: z.number().int().min(1).max(12),
}).refine((value) => value.max_reward >= value.min_reward, {
  message: "Maximum reward must be at least the minimum",
  path: ["max_reward"],
});

export type RewardSettings = z.infer<typeof rewardSettingsSchema>;

export const rewardTaskSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  reward_type: rewardTypeSchema,
  status: z.enum(["started", "pending", "verified", "used", "rejected", "expired"]),
  verification_method: z.enum(["manual_review", "verified_deposit", "automatic"]),
  created_at: z.string(),
  submitted_at: z.string().nullable(),
  verified_at: z.string().nullable(),
  verified_by: z.string(),
  expires_at: z.string(),
  custom_task_id: z.string().uuid().nullable().default(null),
  task_type: z.enum(["link", "deposit", "referral", "turnover", "other", "bet", "category_bet", "app_download", "custom", "free", "provider_bet", "rounds", "login_streak", "first_deposit", "social"]).default("link"),
  game_category: z.string().default(""),
  game_provider: z.string().default(""),
  deposit_channel: z.string().default(""),
  rule_key: z.string().default(""),
  target_value: z.number().min(0).default(0),
  fixed_reward: z.number().min(0).default(0),
  referral_requirement: z.enum(["signup", "deposit"]).default("signup"),
  referral_min_deposit: z.number().min(0).default(0),
  progress: z.number().min(0).default(0),
});
export type RewardTask = z.infer<typeof rewardTaskSchema>;

export const rewardClaimSchema = z.object({
  id: z.string().uuid(),
  transaction_id: z.string(),
  request_id: z.string().uuid(),
  task_session_id: z.string().uuid().nullable(),
  user_id: z.string().uuid(),
  user_uid: z.string(),
  username: z.string(),
  reward_type: rewardTypeSchema,
  before_balance: z.number(),
  reward_amount: z.number(),
  after_balance: z.number(),
  status: z.enum(["pending", "completed", "failed"]),
  created_at: z.string(),
  completed_at: z.string().nullable(),
  duplicate: z.boolean().default(false),
});
export type RewardClaim = z.infer<typeof rewardClaimSchema>;

export const rewardHistorySchema = rewardClaimSchema.pick({
  transaction_id: true,
  reward_type: true,
  before_balance: true,
  reward_amount: true,
  after_balance: true,
  status: true,
  created_at: true,
});
export type RewardHistory = z.infer<typeof rewardHistorySchema>;

export const rewardUserSummarySchema = z.object({
  account: z.object({
    uid: z.string(),
    nickname: z.string(),
    balance: z.number(),
    demo: z.boolean(),
  }).nullable(),
  totals: z.object({
    claims: z.number().int(),
    earned: z.number(),
    egg: z.number(),
    wheel: z.number(),
    envelope: z.number(),
  }),
  recent: z.array(rewardHistorySchema),
});
export type RewardUserSummary = z.infer<typeof rewardUserSummarySchema>;

export const rewardAdminRowSchema = z.object({
  transaction_id: z.string(),
  user_id: z.string().uuid(),
  user_uid: z.string(),
  username: z.string(),
  reward_type: rewardTypeSchema,
  before_balance: z.number(),
  reward_amount: z.number(),
  after_balance: z.number(),
  status: z.enum(["pending", "completed", "failed"]),
  created_at: z.string(),
});
export type RewardAdminRow = z.infer<typeof rewardAdminRowSchema>;

export const rewardAdminDataSchema = z.object({
  stats: z.object({
    total_claims: z.number().int(),
    distributed: z.number(),
    pending: z.number().int(),
    completed: z.number().int(),
    active_users: z.number().int(),
    egg: z.number().int(),
    wheel: z.number().int(),
    envelope: z.number().int(),
  }),
  total: z.number().int(),
  rows: z.array(rewardAdminRowSchema),
});
export type RewardAdminData = z.infer<typeof rewardAdminDataSchema>;

export const rewardFilterSchema = z.object({
  q: z.string().trim().max(120).default(""),
  type: z.string().trim().max(20).default(""),
  status: z.string().trim().max(20).default(""),
  from: z.string().max(40).default(""),
  to: z.string().max(40).default(""),
  page: z.number().int().min(1).max(100_000).default(1),
  size: z.number().int().min(1).max(200).default(20),
});
export type RewardFilters = z.infer<typeof rewardFilterSchema>;

function responseErrorMessage(value: unknown): string {
  if (value instanceof Error) return value.message;
  if (!value || typeof value !== "object") return "";
  if ("message" in value && typeof value.message === "string") return value.message;
  if ("error" in value) return responseErrorMessage(value.error);
  return "";
}

export function parseRewardClaimResponse(value: unknown): RewardClaim {
  const parsed = rewardClaimSchema.safeParse(value);
  if (parsed.success) return parsed.data;
  const message = responseErrorMessage(value);
  throw new Error(message || "Reward claim failed");
}

export function rewardError(error: unknown): string {
  const message = responseErrorMessage(error);
  const known: [RegExp, string][] = [
    [/sign in|unauthorized|jwt|session/i, "আবার সাইন ইন করে চেষ্টা করুন।"],
    [/demo balances/i, "Demo ব্যালেন্সে প্রকৃত Reward যোগ করা যাবে না।"],
    [/one-time (task|reward) already/i, "এই একবারের পুরস্কারটি ইতিমধ্যে নেওয়া হয়েছে।"],
    [/daily claim/i, "আজকের Claim সীমা শেষ হয়েছে।"],
    [/daily task/i, "আজকের Task সীমা শেষ হয়েছে।"],
    [/cooldown/i, "Cooldown শেষ হলে আবার চেষ্টা করুন।"],
    [/verified task/i, "Task যাচাই সম্পন্ন না হওয়া পর্যন্ত Claim করা যাবে না।"],
    [/expired/i, "এই Reward বা Task-এর মেয়াদ শেষ হয়েছে।"],
    [/disabled|not available/i, "এই Reward এখন বন্ধ আছে।"],
    [/criteria incomplete/i, "ক্লেইমের আগে নির্ধারিত শর্তগুলো পূরণ করুন।"],
    [/turnover requirement/i, "বাকি টার্নওভার পূরণ হলে উত্তোলন করতে পারবেন।"],
    [/verified deposit/i, "যাচাইকৃত Deposit পাওয়া যায়নি।"],
    [/wallet/i, "আগে Withdrawal Wallet যুক্ত করুন।"],
  ];
  return known.find(([pattern]) => pattern.test(message))?.[1]
    ?? "Reward কাজটি সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।";
}

export function maskRewardWinner(value: string): string {
  const trimmed = value.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length >= 4) return `${digits.slice(0, 2)}${"*".repeat(digits.length - 3)}${digits.slice(-1)}`;
  if (!trimmed) return "Member";
  if (trimmed.length <= 2) return "••";
  return `${trimmed.slice(0, 2)}••••${trimmed.slice(-1)}`;
}

export function money(value: number): string {
  return `৳${value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
