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
    const { error } = await supabaseAdmin
      .from("reward_settings")
      .update({ ...settings, updated_at: new Date().toISOString() })
      .eq("reward_type", data.settings.reward_type);
    if (error) throw new Error("Reward settings were not saved");
    await supabaseAdmin.from("reward_audit_log").insert({
      actor: context.userId,
      action: "reward_settings_updated",
      reward_type: data.settings.reward_type,
      details: { settings },
    });
    return settings;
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
    const { data: account, error: accountError } = await supabaseAdmin
      .from("app_accounts")
      .select("user_id,uid,nickname")
      .eq("uid", data.task.uid)
      .maybeSingle();
    if (accountError || !account?.user_id) throw new Error("Member UID was not found");
    const row = {
      user_id: account.user_id,
      reward_type: data.task.reward_type,
      task_type: data.task.task_type,
      target_value: data.task.target_value,
      reward_amount: data.task.reward_amount,
      referral_requirement: data.task.referral_requirement,
      referral_min_deposit: data.task.referral_min_deposit,
      title: data.task.title,
      instructions: data.task.instructions,
      enabled: data.task.enabled,
      expires_at: data.task.expires_at ? new Date(data.task.expires_at).toISOString() : null,
      created_by: context.userId,
      updated_at: new Date().toISOString(),
    };
    const { data: saved, error } = await supabaseAdmin
      .from("reward_custom_tasks")
      .upsert(row, { onConflict: "user_id,reward_type" })
      .select("*")
      .single();
    if (error) throw new Error("Extra task was not saved");
    await supabaseAdmin.from("reward_audit_log").insert({
      actor: context.userId,
      action: "reward_extra_task_saved",
      reward_type: saved.reward_type,
      details: { task_id: saved.id, member_uid: account.uid, task_type: saved.task_type, target_value: saved.target_value, reward_amount: saved.reward_amount, enabled: saved.enabled },
    });
    return {
      ...extraRewardTaskSchema.parse(saved),
      user_uid: account.uid,
      username: account.nickname,
    };
  });
