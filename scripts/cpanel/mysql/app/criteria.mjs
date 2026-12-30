import { oneOf, scalar } from "./store.mjs";
import { dayStart, isoNow, RuleError, toSqlTime } from "./values.mjs";

const PAID_SQL = "credited=1 AND status IN ('paid','success','completed')";
const VALUE_SQL = "CASE WHEN paid_money>0 THEN paid_money ELSE amount END";
const EPOCH = "1970-01-01T00:00:00.000Z";
const number = async (connection, sql, values) => Number(await scalar(connection, sql, values) ?? 0);

export const periodStart = (settings) => (settings.criteria_period === "daily" ? dayStart() : EPOCH);

export function depositMatches(label, channel) {
  if (!channel) return true;
  const clean = (value) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
  const wanted = { "sm-bkash": "sendmoneybkash", "sm-nagad": "sendmoneynagad" }[channel] ?? clean(channel);
  return clean(label.split(" · ")[0]) === wanted;
}

export async function depositTotal(connection, userId, since, channel = "") {
  if (!channel) {
    return number(connection, `SELECT COALESCE(SUM(${VALUE_SQL}),0) FROM deposit_orders WHERE user_id=? AND ${PAID_SQL} AND created_at>=?`,
      [userId, toSqlTime(since)]);
  }
  const [rows] = await connection.execute(`SELECT method_label, ${VALUE_SQL} AS value FROM deposit_orders
    WHERE user_id=? AND ${PAID_SQL} AND created_at>=?`, [userId, toSqlTime(since)]);
  return rows.filter((row) => depositMatches(row.method_label, channel)).reduce((sum, row) => sum + Number(row.value), 0);
}

/** Real invited members, optionally only those whose own paid deposits reach a minimum. */
export async function referralCount(connection, account, since, minimum = null) {
  const depositor = minimum === null ? "" : `AND (SELECT COALESCE(SUM(${VALUE_SQL}),0) FROM deposit_orders d
    WHERE d.user_id=r.user_id AND ${PAID_SQL} AND d.created_at>=?) >= ?`;
  return number(connection, `SELECT COUNT(*) FROM app_accounts r WHERE r.referred_by=? AND r.user_id IS NOT NULL
    AND r.user_id<>? AND r.demo=0 AND r.created_at>=? ${depositor}`,
  [account.uid, account.user_id, toSqlTime(since), ...(minimum === null ? [] : [toSqlTime(since), String(minimum)])]);
}

export async function stakeTotal(connection, userId, since, column = "stake", filter = {}) {
  const extra = Object.keys(filter);
  return number(connection, `SELECT COALESCE(SUM(${column === "stake" ? "stake" : "qualifying_amount"}),0) FROM verified_turnover_events
    WHERE user_id=? AND created_at>=? ${extra.map((name) => `AND ${name === "category" ? "category" : "provider"}=?`).join(" ")}`,
  [userId, toSqlTime(since), ...Object.values(filter)]);
}

export async function advancedProgress(connection, { type, userId, since, target, category = "", provider = "", channel = "" }) {
  switch (type) {
    case "category_bet": return stakeTotal(connection, userId, since, "stake", { category });
    case "provider_bet": return stakeTotal(connection, userId, since, "stake", { provider });
    case "rounds": return number(connection, `SELECT COUNT(*) FROM verified_turnover_events WHERE user_id=? AND created_at>=?
      AND (?='' OR category=?) AND (?='' OR provider=?)`, [userId, toSqlTime(since), category, category, provider, provider]);
    case "login_streak": {
      const [rows] = await connection.execute("SELECT login_day FROM member_login_days WHERE user_id=? ORDER BY login_day DESC LIMIT 1000", [userId]);
      const days = new Set(rows.map((row) => String(row.login_day).slice(0, 10)));
      const today = Date.parse(dayStart());
      let streak = 0;
      while (days.has(new Date(today - streak * 86400000).toISOString().slice(0, 10))) streak += 1;
      return streak;
    }
    case "first_deposit": {
      const first = await oneOf(connection, "deposit_orders", `user_id=? AND ${PAID_SQL}`, [userId], "ORDER BY created_at,id");
      if (!first || Date.parse(first.created_at) < Date.parse(since) || !depositMatches(first.method_label, channel)) return 0;
      return first.paid_money > 0 ? first.paid_money : first.amount;
    }
    case "free": return target;
    default: return 0;
  }
}

export async function rewardCriteria(connection, rewardType, userId) {
  const settings = await oneOf(connection, "reward_settings", "reward_type=?", [rewardType]);
  const account = await oneOf(connection, "app_accounts", "user_id=?", [userId]);
  if (!settings || !account) throw new RuleError("Reward or account unavailable");
  const now = toSqlTime(isoNow());
  const since = periodStart(settings);
  const deposit = await depositTotal(connection, userId, since);
  // A valid depositor must have a real deposit even when no minimum is configured.
  const minimumReferral = settings.require_depositor_referrals ? Math.max(settings.referral_minimum_deposit, 0.000001) : null;
  const referrals = await referralCount(connection, account, since, minimumReferral);
  const turnover = await stakeTotal(connection, userId, since, "qualifying");
  const bet = await stakeTotal(connection, userId, since);
  const downloaded = Boolean(await oneOf(connection, "member_app_downloads", "user_id=?", [userId]));
  const personal = Boolean(await oneOf(connection, "reward_custom_tasks",
    "user_id=? AND reward_type=? AND enabled=1 AND (expires_at IS NULL OR expires_at>?)", [userId, rewardType, now]));
  const checks = [];
  const missing = [];
  const requirements = [];
  const add = (key, name, done, target, progress, amount) => {
    checks.push(done);
    if (!done) missing.push(name);
    requirements.push({ key, done, target, progress, amount });
  };
  const { minimum_deposit: minimumDeposit } = settings;
  if (settings.require_deposit || minimumDeposit > 0 || settings.eligibility === "depositors") {
    add("deposit", "deposit", deposit > 0 && deposit >= minimumDeposit, minimumDeposit > 0 ? minimumDeposit : 1,
      minimumDeposit > 0 ? Math.min(deposit, minimumDeposit) : Number(deposit > 0), minimumDeposit);
  }
  if (settings.require_app_download) add("app_download", "app_download", downloaded, 1, Number(downloaded), 0);
  if (settings.minimum_referrals > 0) {
    add(settings.require_depositor_referrals ? "valid_referrals" : "referrals", "referrals", referrals >= settings.minimum_referrals,
      settings.minimum_referrals, Math.min(referrals, settings.minimum_referrals),
      settings.require_depositor_referrals ? settings.referral_minimum_deposit : 0);
  }
  if (settings.minimum_turnover > 0) {
    add("turnover", "turnover", turnover >= settings.minimum_turnover, settings.minimum_turnover,
      Math.min(turnover, settings.minimum_turnover), settings.minimum_turnover);
  }
  if (settings.minimum_bet > 0) {
    add("bet", "bet", bet >= settings.minimum_bet, settings.minimum_bet, Math.min(bet, settings.minimum_bet), settings.minimum_bet);
  }
  for (const rule of settings.advanced_rules) {
    const target = Number(rule.target);
    const manual = rule.type === "social" || rule.type === "custom";
    const progress = manual
      ? Number(Boolean(await oneOf(connection, "reward_task_sessions", `user_id=? AND reward_type=? AND rule_key=? AND status='verified'
          AND created_at>=? AND expires_at>?`, [userId, rewardType, rule.key, toSqlTime(since), now])))
      : await advancedProgress(connection, { type: rule.type, userId, since, target,
        category: rule.category ?? "", provider: rule.provider ?? "", channel: rule.deposit_channel ?? "" });
    const done = manual ? progress === 1 : progress >= target;
    checks.push(done);
    if (!done) missing.push("advanced");
    requirements.push({ key: rule.type, rule_key: rule.key, title: rule.title ?? null, url: rule.url ?? null,
      done, target, progress: Math.min(progress, target), amount: 0 });
  }
  let eligible = checks.length === 0 || (settings.criteria_mode === "all" ? !checks.includes(false) : checks.includes(true));
  if (settings.eligibility === "wallet_linked") {
    const done = account.wallet !== "";
    if (!done) { eligible = false; missing.push("wallet"); }
    requirements.push({ key: "wallet", done, target: 1, progress: Number(done), amount: 0 });
  }
  return { reward_type: rewardType, eligible, deposit, referrals, turnover, bet, app_download: downloaded, missing,
    mode: settings.criteria_mode, period: settings.criteria_period, personal_task: personal, requirements };
}
