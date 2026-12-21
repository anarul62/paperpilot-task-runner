import { supabaseAdmin } from "@/integrations/supabase/client.server";

export { refCodeOf } from "./referral-code";

export async function getSettings() {
  const { data } = await supabaseAdmin.from("agent_settings").select("*").eq("id", "default").maybeSingle();
  return {
    referral_enabled: data?.referral_enabled ?? true,
    referral_bonus: data?.referral_bonus ?? 5,
  };
}

type Acc = { uid: string; phone: string; referred_by: string; created_at: string };

/** Downline up to 6 levels: level index 0 = direct referrals. */
export async function downline(rootUid: string) {
  const { data } = await supabaseAdmin
    .from("app_accounts")
    .select("uid, phone, referred_by, created_at")
    .neq("referred_by", "")
    .limit(20000);
  const rows = (data ?? []) as Acc[];
  const byParent = new Map<string, Acc[]>();
  for (const r of rows) {
    const l = byParent.get(r.referred_by) ?? [];
    l.push(r);
    byParent.set(r.referred_by, l);
  }
  const levels: (Acc & { level: number })[][] = [];
  let frontier = [rootUid];
  const seen = new Set([rootUid]);
  for (let lvl = 1; lvl <= 6; lvl += 1) {
    const next: (Acc & { level: number })[] = [];
    for (const p of frontier)
      for (const c of byParent.get(p) ?? [])
        if (!seen.has(c.uid)) {
          seen.add(c.uid);
          next.push({ ...c, level: lvl });
        }
    levels.push(next);
    frontier = next.map((n) => n.uid);
  }
  return levels;
}

/** Approved deposit / withdrawal totals per phone. */
export async function moneyByPhone(phones: string[]) {
  const dep: Record<string, number> = {};
  const wd: Record<string, number> = {};
  if (!phones.length) return { dep, wd };
  for (let i = 0; i < phones.length; i += 300) {
    const chunk = phones.slice(i, i + 300);
    const [d, w] = await Promise.all([
      supabaseAdmin.from("deposit_orders").select("phone, amount, status, credited").in("phone", chunk),
      supabaseAdmin.from("withdrawal_requests").select("phone, amount, status").in("phone", chunk),
    ]);
    for (const r of d.data ?? [])
      if (r.credited || r.status === "paid" || r.status === "success")
        dep[r.phone] = (dep[r.phone] ?? 0) + r.amount;
    for (const r of w.data ?? [])
      if (r.status === "success") wd[r.phone] = (wd[r.phone] ?? 0) + r.amount;
  }
  return { dep, wd };
}
