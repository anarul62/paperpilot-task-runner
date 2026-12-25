import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireMigrationAdmin } from "./migration-access";
import { rewardFilterSchema, rewardSettingsSchema } from "./rewards";
import { extraRewardTaskInputSchema, extraRewardTaskSchema } from "./reward-extra-tasks";

const credential = z.object({ password: z.string().max(300) });

export const loadRewardAdmin = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((data: unknown) => credential.extend({
    filters: rewardFilterSchema,
  }).parse(data))
  .handler(async ({ context, data }) => {
    const { assertRewardPermission, listRewardTaskReviews, loadRewardAdminData } =
      await import("./reward-admin.server");
    await assertRewardPermission(context.userId);
    const [report, tasks] = await Promise.all([
      loadRewardAdminData(data.filters),
      listRewardTaskReviews(),
    ]);
    return { report, tasks };
  });

export const listRewardSettings = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((data: unknown) => credential.parse(data))
  .handler(async ({ context }) => {
    const { assertRewardPermission } = await import("./reward-admin.server");
    await assertRewardPermission(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.from("reward_settings").select("*");
    if (error) throw new Error("Reward settings are unavailable");
    return z.array(rewardSettingsSchema).parse(data ?? []);
  });

export const saveRewardSettings = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((data: unknown) => credential.extend({
    settings: rewardSettingsSchema,
  }).parse(data))
  .handler(async ({ context, data }) => {
    const { assertRewardPermission } = await import("./reward-admin.server");
    await assertRewardPermission(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const settings = {
      ...data.settings,
      expires_at: data.settings.expires_at ? new Date(data.settings.expires_at).toISOString() : null,
    };
    const { data: saved, error } = await supabaseAdmin.rpc("save_reward_control", {
      p_settings: settings,
      p_actor: context.userId,
    });
    if (error) throw new Error("Reward settings were not saved");
    return rewardSettingsSchema.parse(saved);
  });

export const reviewRewardTask = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((data: unknown) => credential.extend({
    sessionId: z.string().uuid(),
    decision: z.enum(["approve", "reject"]),
  }).parse(data))
  .handler(async ({ context, data }) => {
    const { assertRewardPermission } = await import("./reward-admin.server");
    await assertRewardPermission(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const nextStatus = data.decision === "approve" ? "verified" : "rejected";
    const { data: task, error } = await supabaseAdmin
      .from("reward_task_sessions")
      .update({
        status: nextStatus,
        ...(data.decision === "approve"
          ? { verified_at: new Date().toISOString(), verified_by: context.userId }
          : {}),
      })
      .eq("id", data.sessionId)
      .eq("status", "pending")
      .eq("verification_method", "manual_review")
      .gt("expires_at", new Date().toISOString())
      .select("id,reward_type,status")
      .maybeSingle();
    if (error || !task) throw new Error("Task is no longer awaiting review");
    await supabaseAdmin.from("reward_audit_log").insert({
      actor: context.userId,
      action: data.decision === "approve" ? "reward_task_approved" : "reward_task_rejected",
      reward_type: task.reward_type,
      details: { session_id: task.id, status: task.status },
    });
    return task;
  });

export const listExtraRewardTasks = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((data: unknown) => credential.extend({ page: z.number().int().min(1).max(1_000_000) }).parse(data))
  .handler(async ({ context, data }) => {
    const { assertRewardPermission, listExtraRewardTaskRows } = await import("./reward-admin.server");
    await assertRewardPermission(context.userId);
    return listExtraRewardTaskRows(data.page);
  });

export const saveExtraRewardTask = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((data: unknown) => credential.extend({
    task: extraRewardTaskInputSchema,
  }).parse(data))
  .handler(async ({ context, data }) => {
    const { assertRewardPermission } = await import("./reward-admin.server");
    await assertRewardPermission(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const task = {
      ...data.task,
      game_category: ["category_bet", "rounds"].includes(data.task.task_type) ? data.task.game_category : "",
      game_provider: ["provider_bet", "rounds"].includes(data.task.task_type) ? data.task.game_provider : "",
      deposit_channel: ["deposit", "first_deposit"].includes(data.task.task_type) ? data.task.deposit_channel : "",
      expires_at: data.task.expires_at ? new Date(data.task.expires_at).toISOString() : null,
    };
    const { data: saved, error } = await supabaseAdmin.rpc("save_extra_reward_task_control", {
      p_task: task,
      p_actor: context.userId,
    });
    if (error) throw new Error(error.message.includes("UID") ? "Member UID was not found" : error.message.includes("expiry") ? "Task expiry must be in the future" : "Extra task was not saved");
    return extraRewardTaskSchema.safeExtend({ user_uid: z.string(), username: z.string() }).parse(saved);
  });

export const deleteExtraRewardTask = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((data: unknown) => credential.extend({ taskId: z.string().uuid() }).parse(data))
  .handler(async ({ context, data }) => {
    const { assertRewardPermission } = await import("./reward-admin.server");
    await assertRewardPermission(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("delete_extra_reward_task_control", { p_id: data.taskId, p_actor: context.userId });
    if (error) throw new Error("Extra task was not deleted");
    return { deleted: true };
  });
