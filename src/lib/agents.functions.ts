import { requireMigrationAdmin, requireMigrationUser, requireProviderSetup } from "./migration-access";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

async function admin(password: string) {
  const { assertAdmin } = await import("./lgpay.server");
  assertAdmin(password);
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

async function verifyPlayer(phone: string, password: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("app_accounts")
    .select("uid, phone, password, referred_by, is_agent, agent_bonus, referral_earned")
    .eq("phone", phone)
    .maybeSingle();
  if (!data || !data.password || data.password !== password) throw new Error("Unauthorized");
  return { db: supabaseAdmin, me: data };
}

/** Called once after signup: links the new player to the inviter and pays the inviter's bonus. */
export const linkReferral = createServerFn({ method: "POST" })
  .middleware([requireProviderSetup])
  .inputValidator((d: unknown) =>
    z.object({ phone: z.string().min(1).max(40), password: z.string().max(80), ref: z.string().trim().min(1).max(40) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { db, me } = await verifyPlayer(data.phone, data.password);
    if (me.referred_by) return { ok: true, linked: false };
    const { refCodeOf, getSettings } = await import("./agents.server");
    const ref = data.ref.toUpperCase();
    type Inv = { uid: string; phone: string; balance: number; agent_bonus: number | null; referral_earned: number };
    let inviter = null as Inv | null;
    const { data: rows } = await db
      .from("app_accounts")
      .select("uid, phone, balance, agent_bonus, referral_earned")
      .limit(20000);
    for (const r of rows ?? []) {
      if (!r.uid) continue;
      if (r.uid === data.ref || refCodeOf(r.uid) === ref) {
        inviter = r;
        break;
      }
    }
    if (!inviter || inviter.uid === me.uid) return { ok: true, linked: false };
    await db.from("app_accounts").update({ referred_by: inviter.uid }).eq("phone", data.phone);
    const s = await getSettings();
    const bonus = inviter.agent_bonus ?? s.referral_bonus;
    if (s.referral_enabled && bonus > 0) {
      await db
        .from("app_accounts")
        .update({
          balance: inviter.balance + bonus,
          referral_earned: inviter.referral_earned + bonus,
        })
        .eq("phone", inviter.phone);
    }
    return { ok: true, linked: true };
  });

export const getMyReferralSummary = createServerFn({ method: "POST" })
  .middleware([requireMigrationUser])
  .inputValidator((d: unknown) => z.object({ phone: z.string().min(1).max(40), password: z.string().max(80) }).parse(d))
  .handler(async ({ data }) => {
    const { db, me } = await verifyPlayer(data.phone, data.password);
    const { getSettings } = await import("./agents.server");
    const s = await getSettings();
    const { count } = await db.from("app_accounts").select("uid", { count: "exact", head: true }).eq("referred_by", me.uid);
    return {
      totalIncome: me.referral_earned ?? 0,
      totalReferrals: count ?? 0,
      bonusPerPerson: s.referral_enabled ? me.agent_bonus ?? s.referral_bonus : 0,
      code: me.uid,
    };
  });

export const getAgentSettings = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => z.object({ password: z.string() }).parse(d))
  .handler(async ({ data }) => {
    await admin(data.password);
    const { getSettings } = await import("./agents.server");
    return getSettings();
  });

export const saveAgentSettings = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z.object({ password: z.string(), referral_enabled: z.boolean(), referral_bonus: z.number().min(0).max(1000000) }).parse(d),
  )
  .handler(async ({ data }) => {
    const db = await admin(data.password);
    const { error } = await db.from("agent_settings").upsert({
      id: "default",
      referral_enabled: data.referral_enabled,
      referral_bonus: data.referral_bonus,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export type AgentRow = {
  uid: string;
  phone: string;
  salary: number;
  salaryType: string;
  bonus: number | null;
  earned: number;
  direct: number;
  created_at: string;
};

export const listAgents = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => z.object({ password: z.string() }).parse(d))
  .handler(async ({ data }): Promise<AgentRow[]> => {
    const db = await admin(data.password);
    const { data: rows, error } = await db
      .from("app_accounts")
      .select("uid, phone, agent_salary, agent_salary_type, agent_bonus, referral_earned, created_at")
      .eq("is_agent", true)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    const { data: refs } = await db.from("app_accounts").select("referred_by").neq("referred_by", "").limit(20000);
    const cnt: Record<string, number> = {};
    for (const r of refs ?? []) cnt[r.referred_by] = (cnt[r.referred_by] ?? 0) + 1;
    return (rows ?? []).map((r) => ({
      uid: r.uid,
      phone: r.phone,
      salary: r.agent_salary,
      salaryType: r.agent_salary_type,
      bonus: r.agent_bonus === null ? null : r.agent_bonus,
      earned: r.referral_earned,
      direct: cnt[r.uid] ?? 0,
      created_at: r.created_at,
    }));
  });

export const setAgent = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({
        password: z.string(),
        uid: z.string().trim().min(1).max(40),
        isAgent: z.boolean(),
        salary: z.number().min(0).max(100000000).optional(),
        salaryType: z.enum(["day", "week", "month"]).optional(),
        bonus: z.number().min(0).max(1000000).nullable().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const db = await admin(data.password);
    const patch = {
      is_agent: data.isAgent,
      ...(data.salary !== undefined ? { agent_salary: data.salary } : {}),
      ...(data.salaryType ? { agent_salary_type: data.salaryType } : {}),
      ...(data.bonus !== undefined ? { agent_bonus: data.bonus } : {}),
    };
    const { data: upd, error } = await db.from("app_accounts").update(patch).eq("uid", data.uid).select("uid");
    if (error) throw new Error(error.message);
    if (!upd?.length) throw new Error("এই UID এর কোনো ইউজার নেই");
    return { ok: true };
  });

export const getAgentDetails = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => z.object({ password: z.string(), uid: z.string().min(1).max(40) }).parse(d))
  .handler(async ({ data }) => {
    const db = await admin(data.password);
    const { data: me } = await db
      .from("app_accounts")
      .select("uid, phone, agent_salary, agent_salary_type, agent_bonus, referral_earned, is_agent")
      .eq("uid", data.uid)
      .maybeSingle();
    if (!me) throw new Error("User not found");
    const { downline, moneyByPhone } = await import("./agents.server");
    const levels = await downline(me.uid);
    const all = levels.flat();
    const { dep, wd } = await moneyByPhone(all.map((a) => a.phone));
    const members = all.map((a) => ({
      uid: a.uid,
      phone: a.phone,
      level: a.level,
      parent: a.referred_by,
      joined: a.created_at,
      deposit: dep[a.phone] ?? 0,
      withdrawal: wd[a.phone] ?? 0,
    }));
    return {
      uid: me.uid,
      phone: me.phone,
      isAgent: me.is_agent,
      salary: me.agent_salary,
      salaryType: me.agent_salary_type,
      bonus: me.agent_bonus === null ? null : me.agent_bonus,
      earned: me.referral_earned,
      levels: levels.map((l) => l.length),
      totalUsers: all.length,
      totalRecharge: members.reduce((s, m) => s + m.deposit, 0),
      totalWithdrawal: members.reduce((s, m) => s + m.withdrawal, 0),
      members,
    };
  });

/** Admin: attach (or detach with empty inviter) an existing user to an inviter's downline. */
export const setReferrer = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z.object({ password: z.string(), uid: z.string().trim().min(1).max(40), inviter: z.string().trim().max(40) }).parse(d),
  )
  .handler(async ({ data }) => {
    const db = await admin(data.password);
    if (data.inviter === data.uid) throw new Error("নিজেকে নিজের inviter করা যাবে না");
    if (data.inviter) {
      const { data: p } = await db.from("app_accounts").select("uid").eq("uid", data.inviter).maybeSingle();
      if (!p) throw new Error("Inviter UID পাওয়া যায়নি");
      const { downline } = await import("./agents.server");
      if ((await downline(data.uid)).flat().some((m) => m.uid === data.inviter))
        throw new Error("এই inviter ইতিমধ্যে এই ইউজারের downline এ আছে");
    }
    const { data: upd, error } = await db.from("app_accounts").update({ referred_by: data.inviter }).eq("uid", data.uid).select("uid");
    if (error) throw new Error(error.message);
    if (!upd?.length) throw new Error("User UID পাওয়া যায়নি");
    return { ok: true };
  });
