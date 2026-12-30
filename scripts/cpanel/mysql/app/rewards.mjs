import { randomInt } from "node:crypto";
import { records } from "../database.mjs";
import { insertRow, nextSequence, oneOf, rowsOf, scalar, updateRow, updateWhere } from "./store.mjs";
import { advancedProgress, depositTotal, periodStart, referralCount, rewardCriteria, stakeTotal } from "./criteria.mjs";
import { dayStart, isoNow, ms, RuleError, toSqlTime } from "./values.mjs";

const ACTIVE = "status IN ('started','pending','verified')";
const chance = () => randomInt(0, 1_000_000_000) / 1_000_000_000;
const earliest = (...times) => new Date(Math.min(...times.filter(Boolean).map(ms))).toISOString();
const minutesFromNow = (minutes) => new Date(Date.now() + minutes * 60000).toISOString();
const tomorrow = () => new Date(ms(dayStart()) + 86400000).toISOString();
const audit = (connection, actor, action, rewardType, details) =>
  insertRow(connection, "reward_audit_log", { actor, action, reward_type: rewardType, details });

async function lockAccount(connection, userId) {
  const account = await oneOf(connection, "app_accounts", "user_id=?", [userId], "FOR UPDATE");
  if (!account) throw new RuleError("Account not found");
  return account;
}

async function openSettings(connection, rewardType, closed) {
  const settings = await oneOf(connection, "reward_settings", "reward_type=?", [rewardType]);
  if (!settings?.enabled) throw new RuleError(closed);
  if (settings.expires_at && ms(settings.expires_at) <= Date.now()) throw new RuleError("Reward has expired");
  return settings;
}

const tasksToday = async (connection, userId, rewardType) => Number(await scalar(connection,
  "SELECT COUNT(*) FROM reward_task_sessions WHERE user_id=? AND reward_type=? AND created_at>=? AND task_type<>'free'",
  [userId, rewardType, toSqlTime(dayStart())]));

const claimsOfTask = async (connection, taskId, since) => Number(await scalar(connection,
  `SELECT COUNT(*) FROM reward_claims c JOIN reward_task_sessions t ON t.id=c.task_session_id
   WHERE t.custom_task_id=? AND c.status='completed' AND c.created_at>=?`, [taskId, toSqlTime(since)]));

async function startPersonalTask(connection, userId, settings, task) {
  const { reward_type: rewardType } = settings;
  if (task.repeat_mode === "once" && await claimsOfTask(connection, task.id, "1970-01-01T00:00:00Z") > 0) throw new RuleError("One-time task already claimed");
  if (await claimsOfTask(connection, task.id, dayStart()) > 0) throw new RuleError("Extra task already claimed today");
  const current = await oneOf(connection, "reward_task_sessions", `user_id=? AND reward_type=? AND custom_task_id=? AND ${ACTIVE}
    AND expires_at>? AND created_at>=?`, [userId, rewardType, task.id, toSqlTime(isoNow()),
    toSqlTime(task.repeat_mode === "daily" ? dayStart() : "1970-01-01T00:00:00Z")], "ORDER BY created_at DESC");
  if (current) return current;
  await updateWhere(connection, "reward_task_sessions", `user_id=? AND reward_type=? AND custom_task_id=? AND ${ACTIVE}`,
    [userId, rewardType, task.id], { status: "expired" });
  const free = task.task_type === "free";
  if (!free && await tasksToday(connection, userId, rewardType) >= settings.daily_task_limit) throw new RuleError("Daily task limit reached");
  return insertRow(connection, "reward_task_sessions", {
    user_id: userId, reward_type: rewardType, custom_task_id: task.id, task_type: task.task_type,
    verification_method: ["custom", "social"].includes(task.task_type) ? "manual_review" : "automatic",
    expires_at: earliest(minutesFromNow(settings.task_expiry_minutes), settings.expires_at, task.expires_at,
      task.repeat_mode === "daily" ? tomorrow() : null),
    target_value: task.target_value, fixed_reward: task.reward_amount, referral_requirement: task.referral_requirement,
    referral_min_deposit: task.referral_min_deposit, game_category: task.game_category, deposit_channel: task.deposit_channel,
    game_provider: task.game_provider, status: free ? "verified" : "started", verified_at: free ? isoNow() : null,
    verified_by: free ? "free_task" : "", progress: free ? task.target_value : 0,
  });
}

async function startGeneralTask(connection, userId, settings) {
  const { reward_type: rewardType } = settings;
  const general = `user_id=? AND reward_type=? AND custom_task_id IS NULL AND rule_key='' AND ${ACTIVE}`;
  const current = await oneOf(connection, "reward_task_sessions", `${general} AND expires_at>?`,
    [userId, rewardType, toSqlTime(isoNow())], "ORDER BY created_at DESC");
  if (current) return current;
  // An expired ticket no longer holds the member's single active place.
  await updateWhere(connection, "reward_task_sessions", `user_id=? AND reward_type=? AND custom_task_id IS NULL AND ${ACTIVE} AND expires_at<=?`,
    [userId, rewardType, toSqlTime(isoNow())], { status: "expired" });
  if (await tasksToday(connection, userId, rewardType) >= settings.daily_task_limit) throw new RuleError("Daily task limit reached");
  if (!settings.task_enabled || !settings.task_required) throw new RuleError("Reward task is not available");
  return insertRow(connection, "reward_task_sessions", { user_id: userId, reward_type: rewardType,
    verification_method: settings.verification_method, task_type: settings.task_type,
    expires_at: earliest(minutesFromNow(settings.task_expiry_minutes), settings.expires_at) });
}

/** The verified, owned and unexpired session a claim depends on, or null when none is required. */
async function claimSession(connection, userId, settings, sessionId, free) {
  const { reward_type: rewardType } = settings;
  const session = sessionId ? await oneOf(connection, "reward_task_sessions", "id=? AND user_id=? AND reward_type=?",
    [sessionId, userId, rewardType], "FOR UPDATE") : null;
  const assigned = await rowsOf(connection, "reward_custom_tasks",
    "user_id=? AND reward_type=? AND enabled=1 AND (expires_at IS NULL OR expires_at>?)", [userId, rewardType, toSqlTime(isoNow())]);
  const personal = free || assigned.some((task) => task.task_type !== "free")
    || (sessionId && assigned.some((task) => task.id === session?.custom_task_id));
  const refusal = personal ? "Verified extra task required" : "Verified task required";
  if (!sessionId) {
    if (personal || settings.task_required) throw new RuleError(refusal);
    return null;
  }
  if (session?.status !== "verified" || session.rule_key !== "") throw new RuleError(refusal);
  if (personal ? !assigned.some((task) => task.id === session.custom_task_id) : session.custom_task_id) throw new RuleError(refusal);
  if (ms(session.expires_at) <= Date.now()) throw new RuleError("Task session has expired");
  return session;
}

export const memberRewards = {
  async start_reward_task({ connection, userId }, { p_reward_type: rewardType }) {
    await lockAccount(connection, userId);
    const settings = await openSettings(connection, rewardType, "Reward task is not available");
    const task = await oneOf(connection, "reward_custom_tasks", `user_id=? AND reward_type=? AND enabled=1 AND deleted_at IS NULL
      AND (expires_at IS NULL OR expires_at>?)`, [userId, rewardType, toSqlTime(isoNow())],
    "ORDER BY CASE WHEN task_type='free' THEN 1 ELSE 0 END,created_at,id");
    return task ? startPersonalTask(connection, userId, settings, task) : startGeneralTask(connection, userId, settings);
  },

  async start_regular_reward_task({ connection, userId }, { p_reward_type: rewardType }) {
    await lockAccount(connection, userId);
    const settings = await openSettings(connection, rewardType, "Reward task is not available");
    if (!settings.task_enabled || !settings.task_required) throw new RuleError("Reward task is not available");
    return startGeneralTask(connection, userId, settings);
  },

  async start_uid_free_reward_task({ connection, userId }, { p_reward_type: rewardType, p_gift_id: giftId }) {
    await lockAccount(connection, userId);
    const settings = await openSettings(connection, rewardType, "Reward task is not available");
    const gift = await oneOf(connection, "reward_custom_tasks", `id=? AND user_id=? AND reward_type=? AND task_type='free' AND enabled=1
      AND deleted_at IS NULL AND (expires_at IS NULL OR expires_at>?)`, [giftId, userId, rewardType, toSqlTime(isoNow())]);
    if (!gift) throw new RuleError("Free gift is not available");
    return startPersonalTask(connection, userId, settings, gift);
  },

  async submit_reward_task({ connection, userId }, { p_session_id: sessionId }) {
    const account = await lockAccount(connection, userId);
    const session = await oneOf(connection, "reward_task_sessions", "id=? AND user_id=?", [sessionId, userId], "FOR UPDATE");
    if (!session) throw new RuleError("Task session not found");
    const { task_type: type, target_value: target, created_at: since } = session;
    if (["verified", "used"].includes(session.status)) {
      return { verified: session.status === "verified", status: session.status, progress: session.progress, target };
    }
    if (!["started", "pending"].includes(session.status)) throw new RuleError("Task session is not active");
    if (ms(session.expires_at) <= Date.now()) throw new RuleError("Task session has expired");
    const review = session.custom_task_id ? ["custom", "social"].includes(type) : session.verification_method === "manual_review";
    if (review) {
      await updateRow(connection, "reward_task_sessions", session, { status: "pending", submitted_at: isoNow() });
      return { verified: false, status: "pending", ...(session.custom_task_id ? { progress: 0, target } : {}),
        message: "Task submitted for administrator review" };
    }
    if (!session.custom_task_id) {
      if (!(await depositTotal(connection, userId, since) > 0)) {
        return { verified: false, status: "started", message: "No completed deposit was found after this task started" };
      }
      await updateRow(connection, "reward_task_sessions", session,
        { status: "verified", verified_at: isoNow(), verified_by: "verified_deposit", progress: 1, target_value: 1 });
      return { verified: true, status: "verified", progress: 1, target: 1, message: "Deposit verified" };
    }
    let progress;
    if (type === "deposit") progress = await depositTotal(connection, userId, since, session.deposit_channel);
    else if (type === "referral") progress = await referralCount(connection, account, since, session.referral_requirement === "signup" ? null : session.referral_min_deposit);
    else if (type === "turnover") progress = await stakeTotal(connection, userId, since, "qualifying");
    else if (type === "bet") progress = await stakeTotal(connection, userId, since);
    else if (type === "app_download") progress = await oneOf(connection, "member_app_downloads", "user_id=?", [userId]) ? 1 : 0;
    else if (["category_bet", "provider_bet", "rounds", "login_streak", "first_deposit", "free"].includes(type)) {
      progress = await advancedProgress(connection, { type, userId, since, target,
        category: session.game_category, provider: session.game_provider, channel: session.deposit_channel });
    } else throw new RuleError("Unknown extra task type");
    const done = progress >= target;
    await updateRow(connection, "reward_task_sessions", session, { progress: Math.min(progress, target), submitted_at: isoNow(),
      ...(done ? { status: "verified", verified_at: isoNow(), verified_by: `automatic_${type}` } : {}) });
    if (done) await audit(connection, userId, "reward_task_auto_verified", session.reward_type, { session_id: session.id, task_type: type, progress });
    return { verified: done, status: done ? "verified" : "started", progress: Math.min(progress, target), target,
      message: done ? "Task verified" : "Task requirement is not complete" };
  },

  async claim_reward({ connection, userId }, { p_reward_type: rewardType, p_request_id: requestId, p_task_session_id: sessionId = null }) {
    // The account lock serializes every claim of this member before any limit is counted.
    const account = await lockAccount(connection, userId);
    if (account.demo) throw new RuleError("Demo balances cannot receive real rewards");
    const existing = await oneOf(connection, "reward_claims", "user_id=? AND request_id=?", [userId, requestId]);
    if (existing) return { ...existing, duplicate: true };
    const settings = await openSettings(connection, rewardType, "Reward is disabled");
    const candidate = sessionId ? await oneOf(connection, "reward_task_sessions", "id=? AND user_id=? AND reward_type=? AND status='verified' AND task_type='free'",
      [sessionId, userId, rewardType]) : null;
    const gift = candidate?.custom_task_id && ms(candidate.expires_at) > Date.now() ? await oneOf(connection, "reward_custom_tasks",
      "id=? AND user_id=? AND reward_type=? AND task_type='free' AND enabled=1 AND (expires_at IS NULL OR expires_at>?)",
      [candidate.custom_task_id, userId, rewardType, toSqlTime(isoNow())]) : null;
    if (gift) {
      if (await claimsOfTask(connection, gift.id, gift.repeat_mode === "once" ? "1970-01-01T00:00:00Z" : dayStart()) > 0) throw new RuleError("Extra task already claimed");
    } else {
      const [history] = await records(connection, `SELECT COUNT(CASE WHEN c.status='completed' THEN 1 END) AS total,
        COUNT(CASE WHEN c.status='completed' AND c.created_at>=? THEN 1 END) AS today,
        MAX(c.created_at)>? AS cooling
        FROM reward_claims c LEFT JOIN reward_task_sessions t ON t.id=c.task_session_id
        WHERE c.user_id=? AND c.reward_type=? AND NOT (t.id IS NOT NULL AND t.custom_task_id IS NOT NULL AND t.task_type='free')`,
      [toSqlTime(dayStart()), toSqlTime(new Date(Date.now() - settings.cooldown_seconds * 1000)), userId, rewardType]);
      if (settings.claim_repeat_mode === "once" && Number(history.total) > 0) throw new RuleError("One-time reward already claimed");
      if (Number(history.today) >= settings.daily_claim_limit) throw new RuleError("Daily claim limit reached");
      if (Number(history.cooling) === 1) throw new RuleError("Cooldown is active");
      if (settings.eligibility === "depositors" && !await oneOf(connection, "deposit_orders",
        "user_id=? AND credited=1 AND status IN ('paid','success','completed')", [userId])) throw new RuleError("A verified deposit is required");
      if (settings.eligibility === "wallet_linked" && account.wallet === "") throw new RuleError("Link a withdrawal wallet first");
    }
    const session = await claimSession(connection, userId, settings, sessionId, Boolean(gift));
    const claim = await insertRow(connection, "reward_claims", {
      transaction_id: `RWD-${String(await nextSequence(connection, "reward")).padStart(8, "0")}`, request_id: requestId, task_session_id: sessionId,
      user_id: userId, user_uid: account.uid, username: account.nickname, reward_type: rewardType,
      before_balance: account.balance, after_balance: account.balance });
    let amount = 0;
    if (session?.custom_task_id) amount = session.fixed_reward;
    else if (chance() * 100 <= settings.winning_probability) {
      amount = settings.individual_reward > 0 ? settings.individual_reward
        : Math.round((settings.min_reward + chance() * (settings.max_reward - settings.min_reward)) * 100) / 100;
    }
    await connection.execute("UPDATE app_accounts SET balance=balance+?,updated_at=? WHERE user_id=?", [String(amount), toSqlTime(isoNow()), userId]);
    const after = await oneOf(connection, "app_accounts", "user_id=?", [userId]);
    const saved = await updateRow(connection, "reward_claims", claim, { reward_amount: amount, after_balance: after.balance, status: "completed", completed_at: isoNow() });
    if (session) await updateRow(connection, "reward_task_sessions", session, { status: "used" });
    if (session?.custom_task_id) {
      await updateWhere(connection, "reward_custom_tasks", "id=? AND repeat_mode='once'", [session.custom_task_id], { enabled: false, updated_at: isoNow() });
    }
    await audit(connection, userId, "reward_claimed", rewardType, { claim_id: saved.id, transaction_id: saved.transaction_id, amount,
      custom_task_id: session?.custom_task_id ?? null });
    return { ...saved, duplicate: false };
  },

  reward_criteria_status: ({ connection, userId }, { p_reward_type: rewardType }) => rewardCriteria(connection, rewardType, userId),

  async request_reward_rule_review({ connection, userId }, { p_reward_type: rewardType, p_rule_key: ruleKey }) {
    await lockAccount(connection, userId);
    const settings = await oneOf(connection, "reward_settings", "reward_type=?", [rewardType]);
    if (!settings?.enabled) throw new RuleError("Reward is disabled");
    const rule = settings.advanced_rules.find((item) => item.key === ruleKey);
    if (!rule || !["social", "custom"].includes(rule.type)) throw new RuleError("Manual rule not found");
    const current = await oneOf(connection, "reward_task_sessions", `user_id=? AND reward_type=? AND rule_key=? AND created_at>=?
      AND status IN ('pending','verified') AND expires_at>?`,
    [userId, rewardType, ruleKey, toSqlTime(periodStart(settings)), toSqlTime(isoNow())], "ORDER BY created_at DESC");
    if (current) return current;
    await updateWhere(connection, "reward_task_sessions", `user_id=? AND reward_type=? AND custom_task_id IS NULL AND ${ACTIVE} AND expires_at<=?`,
      [userId, rewardType, toSqlTime(isoNow())], { status: "expired" });
    const session = await insertRow(connection, "reward_task_sessions", { user_id: userId, reward_type: rewardType, task_type: rule.type,
      rule_key: ruleKey, target_value: 1, status: "pending", verification_method: "manual_review", submitted_at: isoNow(),
      expires_at: settings.criteria_period === "daily" ? tomorrow() : minutesFromNow(settings.task_expiry_minutes) });
    await audit(connection, userId, "reward_rule_review_requested", rewardType, { session_id: session.id, rule_key: ruleKey });
    return session;
  },

  async reward_user_summary({ connection, userId }) {
    const account = await oneOf(connection, "app_accounts", "user_id=?", [userId]);
    const [totals] = await records(connection, `SELECT COUNT(*) AS claims, COALESCE(SUM(reward_amount),0) AS earned,
      COALESCE(SUM(CASE WHEN reward_type='egg' THEN reward_amount END),0) AS egg,
      COALESCE(SUM(CASE WHEN reward_type='wheel' THEN reward_amount END),0) AS wheel,
      COALESCE(SUM(CASE WHEN reward_type='envelope' THEN reward_amount END),0) AS envelope
      FROM reward_claims WHERE user_id=? AND status='completed'`, [userId]);
    const recent = await rowsOf(connection, "reward_claims", "user_id=?", [userId], "ORDER BY created_at DESC,id DESC LIMIT 10");
    return {
      account: account && { uid: account.uid, nickname: account.nickname, balance: account.balance, demo: account.demo },
      totals: Object.fromEntries(Object.entries(totals).map(([name, value]) => [name, Number(value)])),
      recent: recent.map((row) => ({ transaction_id: row.transaction_id, reward_type: row.reward_type, before_balance: row.before_balance,
        reward_amount: row.reward_amount, after_balance: row.after_balance, status: row.status, created_at: row.created_at })),
    };
  },

  my_available_extra_rewards: ({ connection, userId }) => rowsOf(connection, "reward_custom_tasks", `user_id=? AND enabled=1 AND deleted_at IS NULL
    AND (expires_at IS NULL OR expires_at>?) AND NOT (task_type='free' AND EXISTS(SELECT 1 FROM reward_task_sessions t
    JOIN reward_claims c ON c.task_session_id=t.id WHERE t.custom_task_id=reward_custom_tasks.id AND c.status='completed'))`,
  [userId, toSqlTime(isoNow())], "ORDER BY created_at,id"),

  async mark_app_download({ connection, userId }) {
    await lockAccount(connection, userId);
    if (!await oneOf(connection, "member_app_downloads", "user_id=?", [userId])) await insertRow(connection, "member_app_downloads", { user_id: userId });
    return { recorded: true };
  },

  async record_member_login_day({ connection, userId }) {
    await lockAccount(connection, userId);
    if (!await oneOf(connection, "member_login_days", "user_id=? AND login_day=?", [userId, isoNow().slice(0, 10)])) {
      await insertRow(connection, "member_login_days", { user_id: userId });
    }
    return null;
  },
};
