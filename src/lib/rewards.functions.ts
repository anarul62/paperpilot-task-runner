import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  rewardClaimSchema,
  rewardSettingsSchema,
  rewardTaskSchema,
  rewardUserSummarySchema,
} from "./rewards";
import { extraRewardTaskSchema } from "./reward-extra-tasks";
import { rewardCriteriaSchema } from "./turnover";

export const loadMyRewards = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [
      { data: settings, error: settingsError },
      { data: summary, error: summaryError },
      { data: customTasks, error: customTasksError },
      criteria,
    ] = await Promise.all([
      context.supabase.from("reward_settings").select("*"),
      context.supabase.rpc("reward_user_summary"),
      context.supabase.rpc("my_available_extra_rewards"),
      Promise.all(["egg", "wheel", "envelope"].map(async (type) => {
        const { data, error } = await context.supabase.rpc("reward_criteria_status", { p_reward_type: type });
        if (error) throw new Error("Reward eligibility is unavailable");
        return rewardCriteriaSchema.parse(data);
      })),
    ]);
    if (settingsError || summaryError || customTasksError) throw new Error("Reward data is unavailable");
    return {
      settings: z.array(rewardSettingsSchema).parse(settings ?? []),
      summary: rewardUserSummarySchema.parse(summary),
      customTasks: z.array(extraRewardTaskSchema).parse(customTasks ?? []),
      criteria,
    };
  });

export const startMyRewardTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ rewardType: z.enum(["egg", "wheel", "envelope"]), regular: z.boolean().optional(), giftId: z.string().uuid().optional() }).parse(data),
  )
  .handler(async ({ context, data }) => {
    const { data: task, error } = await context.supabase.rpc(data.giftId ? "start_uid_free_reward_task" : data.regular ? "start_regular_reward_task" : "start_reward_task", {
      p_reward_type: data.rewardType,
      ...(data.giftId ? { p_gift_id: data.giftId } : {}),
    });
    if (error) throw new Error(error.message);
    return rewardTaskSchema.parse(task);
  });

export const submitMyRewardTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ sessionId: z.string().uuid() }).parse(data))
  .handler(async ({ context, data }) => {
    const { data: result, error } = await context.supabase.rpc("submit_reward_task", {
      p_session_id: data.sessionId,
    });
    if (error) throw new Error(error.message);
    return z.object({
      verified: z.boolean(),
      status: z.enum(["started", "pending", "verified", "used"]),
      message: z.string().optional(),
      progress: z.number().min(0).optional(),
      target: z.number().min(0).optional(),
    }).parse(result);
  });

export const claimMyReward = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({
    rewardType: z.enum(["egg", "wheel", "envelope"]),
    requestId: z.string().uuid(),
    taskSessionId: z.string().uuid().nullable(),
  }).parse(data))
  .handler(async ({ context, data }) => {
    const { data: claim, error } = await context.supabase.rpc("claim_reward", {
      p_reward_type: data.rewardType,
      p_request_id: data.requestId,
      ...(data.taskSessionId ? { p_task_session_id: data.taskSessionId } : {}),
    });
    if (error) throw new Error(error.message);
    return rewardClaimSchema.parse(claim);
  });


/** Submit a global social/custom rule for review; only approval can complete it. */
export const requestMyRewardRuleReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ rewardType: z.enum(["egg", "wheel", "envelope"]), ruleKey: z.string().min(1).max(80) }).parse(data))
  .handler(async ({ context, data }) => {
    const { data: task, error } = await context.supabase.rpc("request_reward_rule_review", { p_reward_type: data.rewardType, p_rule_key: data.ruleKey });
    if (error) throw new Error("Task could not be submitted for review");
    return rewardTaskSchema.parse(task);
  });
