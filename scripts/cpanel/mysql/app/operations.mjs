import { isDuplicate, records } from "../database.mjs";
import { memberRewards } from "./rewards.mjs";
import { createHash, randomUUID } from "node:crypto";
import { insertRow, oneOf, rowsOf, scalar, updateRow, updateWhere } from "./store.mjs";
import { isoNow, ms, RuleError, tableOf, toSqlTime } from "./values.mjs";

const audit = (connection, actor, action, rewardType, details) =>
  insertRow(connection, "reward_audit_log", { actor, action, reward_type: rewardType, details });

/** Member operations: every one runs for the signed-in member only. */
export const memberOperations = {
  ...memberRewards,
  async my_vip_totals({ connection, userId }) {
    return {
      deposit: Number(await scalar(connection, `SELECT COALESCE(SUM(CASE WHEN paid_money>0 THEN paid_money ELSE amount END),0)
        FROM deposit_orders WHERE user_id=? AND credited=1 AND status IN ('paid','success','completed')`, [userId])),
      bet: Number(await scalar(connection, "SELECT COALESCE(SUM(stake),0) FROM verified_turnover_events WHERE user_id=?", [userId])),
    };
  },
  async turnover_user_summary({ connection, userId }) {
    const [row] = await records(connection, `SELECT COALESCE(SUM(required),0) AS required, COALESCE(SUM(completed),0) AS completed,
      COALESCE(SUM(required-completed),0) AS remaining, COUNT(CASE WHEN completed<required THEN 1 END) AS open_count
      FROM turnover_obligations WHERE user_id=?`, [userId]);
    return Object.fromEntries(Object.entries(row).map(([name, value]) => [name, Number(value)]));
  },
};

async function openTicket(connection, input) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const current = await oneOf(connection, "support_tickets", "uid=? AND status<>'closed'", [input.p_uid], "FOR UPDATE");
    if (current) return { ticket: current, created: false };
    try {
      return { ticket: await insertRow(connection, "support_tickets", { uid: input.p_uid, user_id: input.p_user_id, topic: input.p_topic ?? "" }), created: true };
    } catch (error) {
      // Another request opened this member's ticket first.
      if (!isDuplicate(error)) throw error;
    }
  }
  throw new RuleError("could not open a support ticket");
}

const customTask = (task, channel, free) => ({
  target_value: task.target_value, reward_amount: task.reward_amount, referral_requirement: task.referral_requirement ?? "signup",
  referral_min_deposit: task.referral_min_deposit ?? 0, title: task.title ?? "", instructions: task.instructions ?? "",
  enabled: task.enabled, expires_at: task.expires_at || null, game_category: task.game_category ?? "", game_provider: task.game_provider ?? "",
  deposit_channel: channel, task_url: task.task_url ?? "", repeat_mode: free ? "once" : task.repeat_mode ?? "daily",
});

const isMoney = (value) => typeof value === "number" && Number.isFinite(value) && value >= 0 && value === Math.round(value * 100) / 100;


/** Shared manual-game transaction: the serial is the durable idempotency key. */
async function settleManualGameEvent(connection, input) {
  const uid = input.p_uid;
  const serial = input.p_serial;
  const game = input.p_game_code;
  const round = input.p_round ?? "";
  const bet = input.p_bet;
  const win = input.p_win;
  const currency = String(input.p_currency || "BDT").toUpperCase();
  if (!uid || !serial || !game || !isMoney(bet) || !isMoney(win) || bet + win === 0) return { result: "invalid" };
  const account = await oneOf(connection, "app_accounts", "uid=?", [uid], "FOR UPDATE");
  if (!account?.user_id) return { result: "no_account" };
  const before = Math.round(Number(account.balance) * 100) / 100;
  if (input.p_demo_only && !account.demo) return { result: "key_required", balance: before };
  const previous = await oneOf(connection, "game_bet_logs", "serial_number=?", [serial], "FOR UPDATE");
  if (previous) {
    const same = previous.user_id === account.user_id && previous.game_code === game
      && Number(previous.bet_amount) === bet && Number(previous.win_amount) === win;
    return { result: same ? "duplicate" : "conflict", balance: before };
  }
  if (bet > before) return { result: "insufficient", balance: before };
  const after = Math.round((before - bet + win) * 100) / 100;
  await insertRow(connection, "game_bet_logs", {
    id: randomUUID(), user_id: account.user_id, phone: account.phone ?? "", game_code: game,
    bet_amount: bet, win_amount: win, profit_loss: Math.round((win - bet) * 100) / 100,
    balance_before: before, balance_after: after, serial_number: serial, game_round: round, currency_code: currency,
  });
  await connection.execute("UPDATE app_accounts SET balance=?,updated_at=? WHERE id=?", [String(after), toSqlTime(isoNow()), account.id]);
  if (bet > 0) {
    const category = await scalar(connection, `SELECT c.category FROM site_games g JOIN turnover_contributions c ON c.category=LOWER(g.category)
      WHERE g.game_id=? LIMIT 1`, [game]) ?? (await oneOf(connection, "turnover_contributions", "category='other'"))?.category;
    if (category) await insertRow(connection, "verified_turnover_events", {
      user_id: account.user_id, provider: "manual-game", event_id: `${game}:${serial}`,
      category, stake: bet, currency_code: currency, occurred_at: isoNow(),
    });
  }
  return { result: "settled", balance: after };
}

/** Trusted server operations; callers have already checked the panel session or provider signature. */
export const serverOperations = {
  /** The only place a paid deposit reaches a wallet: one locked transaction, credited once. */
  async settle_deposit_order({ connection }, { p_order_sn: orderSn, p_paid_money: paidMoney = null, p_note: note = null }) {
    const order = await oneOf(connection, "deposit_orders", "order_sn=?", [orderSn], "FOR UPDATE");
    if (!order) return { result: "missing" };
    if (order.credited) return { result: "already_credited" };
    if (!(order.amount > 0)) return { result: "invalid_amount" };
    const account = (order.user_id && await oneOf(connection, "app_accounts", "user_id=?", [order.user_id], "FOR UPDATE"))
      || (order.phone && await oneOf(connection, "app_accounts", "phone=?", [order.phone], "FOR UPDATE"));
    if (!account) return { result: "no_account" };
    if (account.demo) return { result: "demo_account" };
    await connection.execute("UPDATE app_accounts SET balance=ROUND(balance+?,2),updated_at=? WHERE id=?", [String(order.amount), toSqlTime(isoNow()), account.id]);
    await updateRow(connection, "deposit_orders", order, { status: "paid", credited: true, user_id: order.user_id ?? account.user_id,
      paid_money: paidMoney ?? order.paid_money, paid_at: order.paid_at ?? isoNow(), callback_msg: note ?? order.callback_msg });
    const { balance } = await oneOf(connection, "app_accounts", "id=?", [account.id]);
    return { result: "credited", amount: order.amount, balance };
  },

  /** Applies one signed game round. The log id is derived from the event, so its primary key allows it once. */
  async settle_game_round({ connection }, { p_user_id: userId, p_uid: uid, p_game_code: game, p_serial: serial, p_bet: bet, p_win: win, p_round: round = "" }) {
    if (!game || !serial || !isMoney(bet) || !isMoney(win) || (bet === 0 && win === 0)) return { result: "invalid" };
    const account = await oneOf(connection, "app_accounts", "user_id=? AND uid=?", [userId, uid], "FOR UPDATE");
    if (!account) return { result: "no_account" };
    const before = Math.round(Number(account.balance) * 100) / 100;
    if (account.demo) return { result: "demo_account", balance: before };
    const id = createHash("md5").update(`${game}:${serial}`).digest("hex").replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
    const log = await oneOf(connection, "game_bet_logs", "serial_number=?", [serial], "FOR UPDATE")
      ?? await oneOf(connection, "game_bet_logs", "id=?", [id], "FOR UPDATE");
    if (log) return { result: log.user_id === userId && log.game_code === game && log.bet_amount === bet && log.win_amount === win ? "duplicate" : "conflict", balance: before };
    if (bet > before) return { result: "insufficient", balance: before };
    const after = Math.round((before - bet + win) * 100) / 100;
    await insertRow(connection, "game_bet_logs", { id, user_id: userId, phone: account.phone ?? "", game_code: game, bet_amount: bet, win_amount: win,
      profit_loss: Math.round((win - bet) * 100) / 100, balance_before: before, balance_after: after, serial_number: serial, game_round: round, currency_code: "BDT" });
    await connection.execute("UPDATE app_accounts SET balance=?,updated_at=? WHERE id=?", [String(after), toSqlTime(isoNow()), account.id]);
    if (bet > 0) {
      const category = await scalar(connection, `SELECT c.category FROM site_games g JOIN turnover_contributions c ON c.category=LOWER(g.category)
        WHERE g.game_id=? LIMIT 1`, [game]) ?? (await oneOf(connection, "turnover_contributions", "category='other'"))?.category;
      if (category) await insertRow(connection, "verified_turnover_events", { user_id: userId, provider: "manual-game", event_id: `${game}:${serial}`,
        category, stake: bet, currency_code: "BDT", occurred_at: isoNow() });
    }
    return { result: "settled", balance: after };
  },

  /** Demo, keyed or combined bet/win manual-game event; the callback checks limits first. */
  async settle_manual_game_event({ connection }, input) {
    return settleManualGameEvent(connection, input);
  },

  /** Keyless manual-game event: a win must claim one unpaid bet within the multiplier limit. */
  async settle_verified_round_event({ connection }, input) {
    const serial = input.p_serial;
    const game = input.p_game_code;
    const rounds = input.p_rounds;
    const bet = input.p_bet;
    const win = input.p_win;
    const maxMultiplier = Number(input.p_max_multiplier);
    if (!serial || !game || !Array.isArray(rounds) || rounds.length === 0 || !isMoney(bet) || !isMoney(win)
      || bet + win === 0 || (bet > 0 && win > 0) || (win > 0 && (!Number.isFinite(maxMultiplier) || maxMultiplier < 1))) {
      return { result: "invalid" };
    }
    const account = await oneOf(connection, "app_accounts", "uid=?", [input.p_uid], "FOR UPDATE");
    if (!account?.user_id) return { result: "no_account" };
    let betId = null;
    if (win > 0 && !await oneOf(connection, "game_bet_logs", "serial_number=?", [serial])) {
      const placeholders = rounds.map(() => "?").join(",");
      const candidates = await rowsOf(connection, "game_bet_logs",
        `user_id=? AND game_code=? AND game_round IN (${placeholders}) AND bet_amount>0 AND win_amount=0
         AND ROUND(bet_amount*?,2)+0.01>=? AND NOT EXISTS (SELECT 1 FROM manual_game_bet_claims c WHERE c.bet_id=game_bet_logs.id)`,
        [account.user_id, game, ...rounds, maxMultiplier, win], "ORDER BY bet_amount,created_at LIMIT 1 FOR UPDATE");
      if (candidates.length === 0) return { result: "unverified", balance: Number(account.balance) };
      betId = candidates[0].id;
    }
    const result = await settleManualGameEvent(connection, {
      p_uid: input.p_uid, p_serial: serial, p_game_code: game, p_round: rounds[0], p_bet: bet,
      p_win: win, p_currency: input.p_currency, p_demo_only: false,
    });
    if (betId && result.result === "settled") await insertRow(connection, "manual_game_bet_claims", { bet_id: betId, win_serial: serial });
    return result;
  },

  async support_post_message({ connection }, input) {
    const { p_sender: sender, p_body: body = "", p_topic: topic = "", p_images: images = [] } = input;
    if (!["user", "admin"].includes(sender)) throw new RuleError("invalid sender");
    const { ticket, created } = sender === "user" ? await openTicket(connection, input)
      : { ticket: await oneOf(connection, "support_tickets", "id=? AND status<>'closed'", [input.p_ticket_id ?? ""], "FOR UPDATE"), created: false };
    if (!ticket) return { ok: false, error: "ticket_closed" };
    const message = await insertRow(connection, "support_messages", { uid: ticket.uid, user_id: ticket.user_id, sender, body, topic, images,
      ticket_id: ticket.id, read_by_admin: sender === "admin", read_by_user: sender === "user" });
    const saved = await updateRow(connection, "support_tickets", ticket, {
      last_message: body ? [...body].slice(0, 200).join("") : "📷", last_sender: sender, last_message_at: message.created_at,
      unread_admin: ticket.unread_admin + (sender === "user" ? 1 : 0),
      status: sender === "admin" && ticket.status === "open" ? "in_progress" : ticket.status, topic: ticket.topic || topic });
    return { ok: true, new_ticket: created, message, ticket: saved };
  },

  async support_dashboard_counts({ connection }) {
    const [row] = await records(connection, `SELECT
      COUNT(DISTINCT CASE WHEN topic='deposit' AND read_by_admin=0 THEN uid END) AS deposit,
      COUNT(DISTINCT CASE WHEN topic='withdraw' AND read_by_admin=0 THEN uid END) AS withdraw,
      COUNT(DISTINCT uid) AS members FROM support_messages WHERE sender='user'`);
    return Object.fromEntries(Object.entries(row).map(([name, value]) => [name, Number(value)]));
  },

  async save_reward_control({ connection }, { p_settings: settings, p_actor: actor }) {
    const current = await oneOf(connection, "reward_settings", "reward_type=?", [settings.reward_type], "FOR UPDATE");
    if (!current) throw new RuleError("Reward settings unavailable");
    const { columns } = tableOf("reward_settings");
    const patch = Object.fromEntries(Object.entries(settings).filter(([name]) => name in columns && !["reward_type", "created_at"].includes(name)));
    const saved = await updateRow(connection, "reward_settings", current, { ...patch, updated_at: isoNow() });
    await audit(connection, actor, "reward_settings_updated", saved.reward_type, { settings: saved });
    return saved;
  },

  async save_turnover_control({ connection }, { p_settings: settings, p_contributions: contributions, p_actor: actor }) {
    const current = await oneOf(connection, "turnover_settings", "id=1", [], "FOR UPDATE");
    if (!current) throw new RuleError("Turnover settings unavailable");
    const saved = await updateRow(connection, "turnover_settings", current, { enabled: settings.enabled,
      deposit_multiplier: settings.deposit_multiplier, withdrawal_lock: settings.withdrawal_lock, updated_at: isoNow() });
    for (const { category, percentage } of contributions) {
      const existing = await oneOf(connection, "turnover_contributions", "category=?", [category], "FOR UPDATE");
      if (existing) await updateRow(connection, "turnover_contributions", existing, { percentage });
      else await insertRow(connection, "turnover_contributions", { category, percentage });
    }
    await audit(connection, actor, "turnover_settings_updated", null, { settings, contributions });
    return saved;
  },

  async save_promotion_announcements({ connection }, { items }) {
    if (!Array.isArray(items) || items.length > 30) throw new RuleError("Maximum 30 announcements");
    for (const item of items) {
      const member = item.target_uid ? await oneOf(connection, "app_accounts", "uid=?", [item.target_uid]) : null;
      if (item.target_uid && !member?.user_id) throw new RuleError("Member UID not found");
      const row = { enabled: item.enabled, title: item.title, image_url: item.image_url, destination: item.destination,
        target_uid: item.target_uid ?? "", target_user_id: member?.user_id ?? null, show_login: item.show_login,
        show_event: item.show_event, position: item.position };
      const existing = await oneOf(connection, "promotion_announcements", "id=?", [item.id], "FOR UPDATE");
      if (existing) await updateRow(connection, "promotion_announcements", existing, { ...row, updated_at: isoNow() });
      else await insertRow(connection, "promotion_announcements", { id: item.id, ...row });
    }
    const kept = items.map((item) => item.id);
    await connection.execute(`DELETE FROM promotion_announcements${kept.length ? ` WHERE id NOT IN (${kept.map(() => "?").join(",")})` : ""}`, kept);
    return null;
  },

  async save_extra_reward_task_control({ connection }, { p_task: task, p_actor: actor }) {
    if (task.enabled && task.expires_at && ms(task.expires_at) <= Date.now()) throw new RuleError("Task expiry must be in the future");
    const member = await oneOf(connection, "app_accounts", "uid=?", [task.uid], "FOR UPDATE");
    if (!member?.user_id) throw new RuleError("Member UID was not found");
    const channel = task.deposit_channel ?? "";
    if (channel && !await oneOf(connection, "payment_types", "code=? AND active=1 AND deleted=0", [channel])) throw new RuleError("Deposit channel is not available");
    const free = task.task_type === "free";
    const patch = customTask(task, channel, free);
    let saved;
    if (task.id) {
      const current = await oneOf(connection, "reward_custom_tasks", "id=? AND user_id=? AND deleted_at IS NULL", [task.id, member.user_id], "FOR UPDATE");
      if (current?.reward_type !== task.reward_type || current.task_type !== task.task_type) throw new RuleError("Task cannot be changed to another member or channel");
      saved = await updateRow(connection, "reward_custom_tasks", current, { ...patch, updated_at: isoNow() });
    } else {
      const current = free ? null : await oneOf(connection, "reward_custom_tasks",
        "user_id=? AND reward_type=? AND task_type<>'free' AND deleted_at IS NULL", [member.user_id, task.reward_type], "FOR UPDATE");
      saved = current
        ? await updateRow(connection, "reward_custom_tasks", current, { ...patch, task_type: task.task_type, created_by: actor, updated_at: isoNow() })
        : await insertRow(connection, "reward_custom_tasks", { ...patch, user_id: member.user_id, reward_type: task.reward_type, task_type: task.task_type, created_by: actor });
    }
    await audit(connection, actor, "reward_extra_task_saved", saved.reward_type, { task_id: saved.id, member_uid: member.uid, task_type: saved.task_type,
      target_value: saved.target_value, reward_amount: saved.reward_amount, enabled: saved.enabled });
    if (saved.enabled && !task.id) {
      await insertRow(connection, "member_notifications", { uid: member.uid, user_id: member.user_id, title: "আপনার জন্য নতুন রিওয়ার্ড টাস্ক",
        body: `${saved.title || "Reward task"} — ${saved.reward_type} পুরস্কারের Claim বাটনে চাপ দিয়ে দেখুন।` });
    }
    return { ...saved, user_uid: member.uid, username: member.nickname };
  },

  async delete_extra_reward_task_control({ connection }, { p_id: id, p_actor: actor }) {
    const task = await oneOf(connection, "reward_custom_tasks", "id=? AND deleted_at IS NULL", [id], "FOR UPDATE");
    if (!task) throw new RuleError("Task is no longer available");
    await updateRow(connection, "reward_custom_tasks", task, { enabled: false, deleted_at: isoNow(), updated_at: isoNow() });
    await updateWhere(connection, "reward_task_sessions", "custom_task_id=? AND status IN ('started','pending','verified')", [id], { status: "expired" });
    await audit(connection, actor, "reward_extra_task_deleted", task.reward_type, { task_id: task.id, user_id: task.user_id });
    return null;
  },

  async reward_admin_claims({ connection }, input) {
    const page = Math.max(1, Math.trunc(Number(input.p_page ?? 1)) || 1);
    const size = Math.min(200, Math.max(1, Math.trunc(Number(input.p_size ?? 20)) || 20));
    const where = ["1=1"];
    const values = [];
    if (input.p_q) {
      const like = `%${input.p_q}%`;
      where.push("(user_uid LIKE ? OR LOWER(username) LIKE LOWER(?) OR LOWER(transaction_id) LIKE LOWER(?))");
      values.push(like, like, like);
    }
    if (input.p_type) { where.push("reward_type=?"); values.push(input.p_type); }
    if (input.p_status) { where.push("status=?"); values.push(input.p_status); }
    if (input.p_from) { where.push("created_at>=?"); values.push(toSqlTime(input.p_from)); }
    if (input.p_to) { where.push("created_at<=?"); values.push(toSqlTime(input.p_to)); }
    const [stats] = await records(connection, `SELECT COUNT(*) AS total_claims,
      COALESCE(SUM(CASE WHEN status='completed' THEN reward_amount END),0) AS distributed,
      COUNT(CASE WHEN status='pending' THEN 1 END) AS pending, COUNT(CASE WHEN status='completed' THEN 1 END) AS completed,
      COUNT(DISTINCT CASE WHEN status='completed' AND created_at>=? THEN user_id END) AS active_users,
      COUNT(CASE WHEN reward_type='egg' THEN 1 END) AS egg, COUNT(CASE WHEN reward_type='wheel' THEN 1 END) AS wheel,
      COUNT(CASE WHEN reward_type='envelope' THEN 1 END) AS envelope FROM reward_claims`, [toSqlTime(new Date(Date.now() - 30 * 86400000))]);
    const filter = where.join(" AND ");
    const rows = await rowsOf(connection, "reward_claims", filter, values, `ORDER BY created_at DESC,id DESC LIMIT ${size} OFFSET ${(page - 1) * size}`);
    return {
      stats: Object.fromEntries(Object.entries(stats).map(([name, value]) => [name, Number(value)])),
      total: Number(await scalar(connection, `SELECT COUNT(*) FROM reward_claims WHERE ${filter}`, values)),
      rows: rows.map((row) => ({ transaction_id: row.transaction_id, user_id: row.user_id, user_uid: row.user_uid, username: row.username,
        reward_type: row.reward_type, before_balance: row.before_balance, reward_amount: row.reward_amount, after_balance: row.after_balance,
        status: row.status, created_at: row.created_at })),
    };
  },
};
