import { z } from "zod";
import { rewardAuditFilterSchema, rewardAuditRowSchema, safeAuditDetails, type RewardAuditFilters, type RewardAuditRow } from "./reward-audit";

export async function readRewardAudit(userId: string, input: RewardAuditFilters) {
  const { assertRewardPermission } = await import("./reward-admin.server");
  await assertRewardPermission(userId);
  const filters = rewardAuditFilterSchema.parse(input);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const rows: RewardAuditRow[] = [];
  let before = filters.before;
  // Read up to 21 despite a lower Data API cap; the extra row proves there is another page.
  while (rows.length < 21) {
    let query = supabaseAdmin.from("reward_audit_log")
      .select("id,actor,action,reward_type,details,created_at")
      .order("id", { ascending: false }).limit(21 - rows.length);
    if (before !== null) query = query.lt("id", before);
    if (filters.action) query = query.eq("action", filters.action);
    if (filters.type) query = query.eq("reward_type", filters.type);
    const { data, error } = await query;
    if (error) throw new Error("পরিবর্তনের ইতিহাস লোড করা যায়নি।");
    const page = z.array(rewardAuditRowSchema).parse(data ?? []);
    if (page.length === 0) break;
    rows.push(...page);
    const last = page.at(-1);
    if (!last) break;
    before = last.id;
  }
  const visible = rows.slice(0, 20).map((row) => ({ ...row, details: safeAuditDetails(row.details) }));
  return { rows: visible, next: rows.length > 20 ? visible.at(-1)?.id ?? null : null };
}