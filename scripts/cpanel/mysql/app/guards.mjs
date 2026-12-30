import { insertRow, oneOf, rowsOf, updateRow } from "./store.mjs";
import { ms, RuleError } from "./values.mjs";
import { rewardCriteria } from "./criteria.mjs";

/** The rules the hosted database enforced with triggers. Every write passes through here. */
export const PAID = ["paid", "success", "completed"];
const RULE_TYPES = ["category_bet", "provider_bet", "rounds", "login_streak", "first_deposit", "social", "custom", "free"];
const round2 = (value) => Math.round((value + Number.EPSILON) * 100) / 100;
export const depositValue = (order) => (order.paid_money > 0 ? order.paid_money : order.amount);
export const isPaid = (order) => Boolean(order?.credited) && PAID.includes(order.status);

export function assertDeletable(table) {
  if (table === "support_tickets" || table === "support_messages") throw new RuleError("Support history cannot be deleted");
  if (["reward_claims", "reward_task_sessions", "reward_audit_log"].includes(table)) throw new RuleError("Reward history is permanent");
}

function validateAdvancedRules(rules) {
  if (!Array.isArray(rules) || rules.length > 16) throw new RuleError("Invalid advanced rules");
  const keys = new Set();
  for (const rule of rules) {
    const target = Number(rule?.target);
    if (!rule || typeof rule !== "object" || !RULE_TYPES.includes(rule.type) || !/^[a-z0-9_-]{1,80}$/.test(rule.key ?? "")
      || !(target > 0) || target > 1000000) throw new RuleError("Invalid advanced rule");
    if (keys.has(rule.key)) throw new RuleError("Duplicate advanced rule");
    keys.add(rule.key);
    if (rule.type === "category_bet" && !rule.category) throw new RuleError("Choose a game category");
    if (rule.type === "provider_bet" && !rule.provider) throw new RuleError("Choose a provider");
    if (rule.url && !rule.url.startsWith("https://")) throw new RuleError("Task links must use HTTPS");
  }
}

async function guardWithdrawal(connection, old, next) {
  if (old && (old.status === next.status || !["success", "approved", "processing"].includes(next.status))) return;
  const config = await oneOf(connection, "turnover_settings", "id=1");
  if (!config?.enabled || !config.withdrawal_lock) return;
  if (!next.user_id) throw new RuleError("Verified withdrawal account required");
  await oneOf(connection, "app_accounts", "user_id=?", [next.user_id], "FOR UPDATE");
  if (await oneOf(connection, "turnover_obligations", "user_id=? AND completed<required", [next.user_id])) {
    throw new RuleError("Turnover requirement incomplete");
  }
}

async function guardClaim(connection, claim) {
  const settings = await oneOf(connection, "reward_settings", "reward_type=?", [claim.reward_type], "LOCK IN SHARE MODE");
  const session = claim.task_session_id ? await oneOf(connection, "reward_task_sessions",
    "id=? AND user_id=? AND reward_type=? AND status='verified'", [claim.task_session_id, claim.user_id, claim.reward_type]) : null;
  if (session?.custom_task_id) {
    if (settings?.personal_task_override) return;
    const gift = await oneOf(connection, "reward_custom_tasks", "id=? AND user_id=? AND reward_type=?",
      [session.custom_task_id, claim.user_id, claim.reward_type]);
    const now = Date.now();
    if (gift?.enabled && gift.task_type === "free" && session.task_type === "free" && ms(session.expires_at) > now
      && (!gift.expires_at || ms(gift.expires_at) > now)) return;
  }
  const outcome = await rewardCriteria(connection, claim.reward_type, claim.user_id);
  if (!outcome.eligible) throw new RuleError(`Reward criteria incomplete: ${JSON.stringify(outcome.missing)}`);
}

export async function beforeWrite(connection, table, old, next) {
  if (table === "app_accounts" && (!old || old.uid !== next.uid) && !/^[0-9]{5,9}$/.test(next.uid)) {
    throw new RuleError("Member UID must be 5 to 9 digits", "23514");
  }
  if (table === "reward_custom_tasks" && next.task_type === "app_download") return { ...next, repeat_mode: "once" };
  if (table === "reward_settings") validateAdvancedRules(next.advanced_rules);
  if (table === "withdrawal_requests") await guardWithdrawal(connection, old, next);
  if (table === "reward_claims" && !old) await guardClaim(connection, next);
  if (table === "verified_turnover_events" && !old) {
    if (ms(next.occurred_at) > Date.now()) throw new RuleError("Future turnover event rejected");
    if (!await oneOf(connection, "app_accounts", "user_id=?", [next.user_id], "FOR UPDATE")) throw new RuleError("Account unavailable");
    const rate = (await oneOf(connection, "turnover_contributions", "category=?", [next.category]))?.percentage ?? null;
    return { ...next, contribution: rate, qualifying_amount: rate === null ? null : round2(Number(next.stake) * rate / 100) };
  }
  return next;
}

async function captureObligation(connection, row, kind, value, multiplier) {
  if (!(multiplier > 0) || !(value > 0)) return;
  await oneOf(connection, "app_accounts", "user_id=?", [row.user_id], "FOR UPDATE");
  if (await oneOf(connection, "turnover_obligations", "source_type=? AND source_id=?", [kind, row.id])) return;
  await insertRow(connection, "turnover_obligations", { user_id: row.user_id, source_type: kind, source_id: row.id,
    principal: value, multiplier, required: round2(value * multiplier) });
}

export async function afterWrite(connection, table, old, row) {
  if (table === "deposit_orders" && row.user_id && isPaid(row) && !isPaid(old)) {
    const config = await oneOf(connection, "turnover_settings", "id=1");
    if (config?.enabled) await captureObligation(connection, row, "deposit", depositValue(row), config.deposit_multiplier);
  }
  if (table === "reward_claims" && row.status === "completed" && old?.status !== "completed") {
    const config = await oneOf(connection, "turnover_settings", "id=1");
    if (config?.enabled) {
      const settings = await oneOf(connection, "reward_settings", "reward_type=?", [row.reward_type]);
      await captureObligation(connection, row, "reward", row.reward_amount, settings?.bonus_turnover_multiplier ?? 0);
    }
  }
  if (table === "verified_turnover_events" && !old) {
    let available = row.qualifying_amount;
    const open = await rowsOf(connection, "turnover_obligations", "user_id=? AND completed<required AND created_at<=?",
      [row.user_id, row.occurred_at.slice(0, 26).replace("T", " ").replace("+00:00", "")], "ORDER BY created_at,id FOR UPDATE");
    for (const obligation of open) {
      if (available <= 0) break;
      const applied = Math.min(available, round2(obligation.required - obligation.completed));
      await updateRow(connection, "turnover_obligations", obligation, { completed: round2(obligation.completed + applied) });
      available = round2(available - applied);
    }
  }
}
