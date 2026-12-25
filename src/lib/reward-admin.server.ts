import {
  rewardAdminDataSchema,
  rewardFilterSchema,
  type RewardAdminData,
  type RewardFilters,
} from "./rewards";
import { extraRewardTaskSchema, type AdminExtraRewardTask } from "./reward-extra-tasks";
import { z } from "zod";

export async function assertRewardPermission(userId: string) {
  const { getAdminUserById } = await import("./admin-users.server");
  const extraAdmin = await getAdminUserById(userId);
  if (extraAdmin && (!extraAdmin.active || !extraAdmin.permissions.includes("rewards"))) {
    throw new Error("Unauthorized");
  }
}

export async function loadRewardAdminData(input: RewardFilters): Promise<RewardAdminData> {
  const filters = rewardFilterSchema.parse(input);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("reward_admin_claims", {
    p_q: filters.q,
    p_type: filters.type,
    p_status: filters.status,
    ...(filters.from ? { p_from: new Date(filters.from).toISOString() } : {}),
    ...(filters.to ? { p_to: new Date(filters.to).toISOString() } : {}),
    p_page: filters.page,
    p_size: filters.size,
  });
  if (error) throw new Error("Reward report is unavailable");
  return rewardAdminDataSchema.parse(data);
}

export async function listRewardTaskReviews() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: tasks, error } = await supabaseAdmin
    .from("reward_task_sessions")
    .select("id,user_id,reward_type,status,verification_method,created_at,submitted_at,expires_at,task_type,rule_key,custom_task_id,target_value,progress")
    .in("status", ["started", "pending", "verified"])
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error("Task reviews are unavailable");
  const rows = tasks ?? [];
  const userIds = [...new Set(rows.map((row) => row.user_id))];
  const { data: accounts, error: accountError } = userIds.length
    ? await supabaseAdmin.from("app_accounts").select("user_id,uid,nickname").in("user_id", userIds)
    : { data: [], error: null };
  if (accountError) throw new Error("Task account data is unavailable");
  const byUser = new Map((accounts ?? []).map((account) => [account.user_id, account]));
  const { data: settings, error: settingsError } = await supabaseAdmin.from("reward_settings").select("reward_type,advanced_rules");
  if (settingsError) throw new Error("Task instructions are unavailable");
  const { advancedRulesSchema } = await import("./advanced-reward-rules");
  const rules = new Map((settings ?? []).map((setting) => [setting.reward_type, advancedRulesSchema.parse(setting.advanced_rules ?? [])]));
  const customIds = [...new Set(rows.flatMap((row) => row.custom_task_id ? [row.custom_task_id] : []))];
  const { data: assignments, error: assignmentError } = customIds.length ? await supabaseAdmin.from("reward_custom_tasks").select("id,title,instructions,task_url").in("id", customIds) : { data: [], error: null };
  if (assignmentError) throw new Error("Task instructions are unavailable");
  const byAssignment = new Map((assignments ?? []).map((assignment) => [assignment.id, assignment]));
  return rows.map((row) => {
    const rule = rules.get(row.reward_type)?.find((item) => item.key === row.rule_key);
    const assignment = row.custom_task_id ? byAssignment.get(row.custom_task_id) : undefined;
    return {
      ...row,
      title: assignment?.title || rule?.title || row.task_type,
      instructions: assignment?.instructions ?? "",
      task_url: assignment?.task_url || rule?.url || "",
      uid: byUser.get(row.user_id)?.uid ?? "",
      nickname: byUser.get(row.user_id)?.nickname ?? "",
    };
  });
}

export async function listExtraRewardTaskRows(page: number): Promise<{ tasks: AdminExtraRewardTask[]; total: number }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { count, error: countError } = await supabaseAdmin
    .from("reward_custom_tasks")
    .select("id", { count: "exact", head: true }).is("deleted_at", null);
  if (countError) throw new Error("Extra reward tasks are unavailable");
  const rows: z.infer<typeof extraRewardTaskSchema>[] = [];
  let offset = (page - 1) * 20;
  while (rows.length < 20 && offset < (count ?? 0)) {
    const { data, error } = await supabaseAdmin.from("reward_custom_tasks")
      .select("*").is("deleted_at", null).order("created_at", { ascending: false }).order("id", { ascending: false })
      .range(offset, offset + 19 - rows.length);
    if (error) throw new Error("Extra reward tasks are unavailable");
    const batch = z.array(extraRewardTaskSchema).parse(data ?? []);
    if (!batch.length) break;
    rows.push(...batch);
    offset += batch.length;
  }
  const userIds = [...new Set(rows.map((row) => row.user_id))];
  const { data: accounts, error: accountError } = userIds.length
    ? await supabaseAdmin.from("app_accounts").select("user_id,uid,nickname").in("user_id", userIds)
    : { data: [], error: null };
  if (accountError) throw new Error("Extra task account data is unavailable");
  const byUser = new Map((accounts ?? []).map((account) => [account.user_id, account]));
  return { total: count ?? 0, tasks: rows.map((row) => ({
    ...row,
    user_uid: byUser.get(row.user_id)?.uid ?? "",
    username: byUser.get(row.user_id)?.nickname ?? "",
  })) };
}

export function rewardCsvRow(values: (string | number)[]): string {
  return `${values.map((value) => {
    const raw = String(value);
    const text = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  }).join(",")}\r\n`;
}
