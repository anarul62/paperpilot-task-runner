import {
  rewardAdminDataSchema,
  rewardFilterSchema,
  type RewardAdminData,
  type RewardFilters,
} from "./rewards";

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
    .select("id,user_id,reward_type,status,verification_method,created_at,submitted_at,expires_at")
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
  return rows.map((row) => ({
    ...row,
    uid: byUser.get(row.user_id)?.uid ?? "",
    nickname: byUser.get(row.user_id)?.nickname ?? "",
  }));
}

export function rewardCsvRow(values: (string | number)[]): string {
  return `${values.map((value) => {
    const raw = String(value);
    const text = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  }).join(",")}\r\n`;
}
