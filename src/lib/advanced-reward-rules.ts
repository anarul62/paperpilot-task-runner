import { z } from "zod";

export const ADVANCED_RULE_TYPES = ["category_bet", "provider_bet", "rounds", "login_streak", "first_deposit", "social", "custom", "free"] as const;
export const ADVANCED_RULE_LABELS = {
  category_bet: "Game Category Bet",
  provider_bet: "Provider Bet",
  rounds: "Verified Bet Count",
  login_streak: "Daily Login Streak",
  first_deposit: "First Deposit",
  social: "Social Channel Join (admin review)",
  custom: "Custom Task (admin review)",
  free: "Free Reward",
};
export const advancedRuleSchema = z.object({
  key: z.string().min(1).max(80).regex(/^[a-z0-9_-]+$/),
  type: z.enum(ADVANCED_RULE_TYPES),
  target: z.number().positive().max(1_000_000),
  title: z.string().trim().max(160).default(""),
  url: z.string().trim().max(500).refine((value) => value === "" || /^https:\/\//i.test(value), "Task links must use HTTPS").default(""),
  category: z.string().trim().max(80).regex(/^[a-z0-9_-]*$/).default(""),
  provider: z.string().trim().max(80).default(""),
  deposit_channel: z.string().trim().max(80).default(""),
}).refine((rule) => rule.type !== "category_bet" || rule.category !== "", { message: "Choose the game category", path: ["category"] })
  .refine((rule) => rule.type !== "provider_bet" || rule.provider !== "", { message: "Choose the provider", path: ["provider"] });
export const advancedRulesSchema = z.array(advancedRuleSchema).max(16).refine((rules) => new Set(rules.map((rule) => rule.key)).size === rules.length, "Rule keys must be unique");
export type AdvancedRewardRule = z.infer<typeof advancedRuleSchema>;
export type AdvancedRuleType = (typeof ADVANCED_RULE_TYPES)[number];

export function newAdvancedRule(type: AdvancedRuleType): AdvancedRewardRule {
  const target = ["social", "custom", "free"].includes(type) ? 1 : type === "login_streak" ? 3 : type === "rounds" ? 10 : 100;
  return { key: type, type, target, title: "", url: "", category: type === "category_bet" ? "slots" : "", provider: "", deposit_channel: "" };
}
