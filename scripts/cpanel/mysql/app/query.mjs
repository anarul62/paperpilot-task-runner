import { isDuplicate, records } from "../database.mjs";
import { assertDeletable } from "./guards.mjs";
import { memberOperations, serverOperations } from "./operations.mjs";
import { insertRow, oneOf, updateRow } from "./store.mjs";
import { columnOf, decodeRow, encode, RuleError, tableOf } from "./values.mjs";

const OPERATORS = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=" };
const OWNER = "user_id=?";
/** The method `await` calls: a query runs when it is awaited. */
const AWAITED = Promise.prototype.then.name;

/** What a signed-in member may read, matching the hosted access policies. */
const MEMBER_READ = {
  ...Object.fromEntries(["app_accounts", "deposit_orders", "game_bet_logs", "member_notifications", "send_money_logs", "withdrawal_requests",
    "withdrawal_resets", "user_roles", "reward_task_sessions", "reward_claims", "reward_custom_tasks", "turnover_obligations",
    "verified_turnover_events", "member_app_downloads", "member_login_days"].map((table) => [table, OWNER])),
  ...Object.fromEntries(["reward_settings", "turnover_settings", "turnover_contributions", "promotion_message_settings", "page_seo",
    "website_settings", "website_theme_settings"].map((table) => [table, "1=1"])),
  promotion_announcements: "enabled=1 AND (target_user_id IS NULL OR target_user_id=?)",
  support_tickets: `${OWNER} AND status<>'closed'`,
};
const MEMBER_EDIT = { app_accounts: ["nickname", "wallet"] };

function comparison(table, column, operator, value) {
  const { type } = columnOf(table, column);
  const name = `\`${column}\``;
  if (operator === "is") {
    if (value === null || value === "null") return { sql: `${name} IS NULL`, values: [] };
    return { sql: `${name}=?`, values: [encode(table, column, value)] };
  }
  if (operator === "in") {
    if (value.length === 0) return { sql: "1=0", values: [] };
    return { sql: `${name} IN (${value.map(() => "?").join(",")})`, values: value.map((item) => encode(table, column, item)) };
  }
  if (operator === "ilike" || operator === "like") {
    const side = (text) => (operator === "ilike" ? `LOWER(${text})` : text);
    return { sql: `${side(name)} LIKE ${side("?")}`, values: [String(value).replaceAll("*", "%")] };
  }
  const symbol = Object.hasOwn(OPERATORS, operator) ? OPERATORS[operator] : null;
  if (!symbol) throw new RuleError(`Unsupported filter ${operator}`);
  return { sql: `${name}${symbol}${type === "numeric" ? "CAST(? AS DECIMAL(24,6))" : "?"}`, values: [encode(table, column, value)] };
}

function splitTopLevel(text) {
  const parts = [];
  let depth = 0;
  let current = "";
  for (const char of text) {
    if (char === "(") depth += 1;
    if (char === ")") depth -= 1;
    if (char === "," && depth === 0) { parts.push(current); current = ""; } else current += char;
  }
  return [...parts, current];
}

/** The `a.eq.1,and(b.lt.2,c.is.null)` filter language used by the site. */
export function parseFilters(table, text, joiner = "OR") {
  const parts = splitTopLevel(text).map((part) => {
    const group = /^(and|or)\((.*)\)$/s.exec(part);
    if (group) return parseFilters(table, group[2], group[1].toUpperCase());
    const match = /^([a-z_][a-z0-9_]*)\.([a-z]+)\.(.*)$/s.exec(part);
    if (!match) throw new RuleError("Invalid filter");
    const [, column, operator, value] = match;
    return comparison(table, column, operator, operator === "in" ? value.replace(/^\(|\)$/g, "").split(",") : value);
  });
  return { sql: `(${parts.map((part) => part.sql).join(` ${joiner} `)})`, values: parts.flatMap((part) => part.values) };
}

function failure(error) {
  if (isDuplicate(error)) return { message: "duplicate key value violates unique constraint", code: "23505", details: null, hint: null };
  if (error instanceof RuleError) return { message: error.message, code: error.code, details: null, hint: null };
  console.error("[mysql]", error?.code ?? "", error?.message ?? error);
  return { message: "Database request failed", code: String(error?.code ?? "XX000"), details: null, hint: null };
}

class Query {
  #db; #member; #table; #action = "select"; #rows = []; #filters = []; #orders = []; #limit = Infinity; #offset = 0;
  #columns = null; #count = false; #head = false; #single = null; #conflict = null; #ignore = false;

  constructor(db, member, table) { this.#db = db; this.#member = member; this.#table = table; }

  select(columns = "*", { count, head = false } = {}) {
    this.#columns = columns.split(",").map((name) => name.trim()).filter(Boolean);
    this.#count = Boolean(count);
    this.#head = head;
    return this;
  }
  insert(rows) { this.#action = "insert"; this.#rows = Array.isArray(rows) ? rows : [rows]; return this; }
  upsert(rows, { onConflict, ignoreDuplicates = false } = {}) {
    this.insert(rows);
    this.#action = "upsert";
    this.#conflict = onConflict ? onConflict.split(",").map((name) => name.trim()) : tableOf(this.#table).primary;
    this.#ignore = ignoreDuplicates;
    return this;
  }
  update(patch) { this.#action = "update"; this.#rows = [patch]; return this; }
  delete() { this.#action = "delete"; return this; }

  #where(column, operator, value) { this.#filters.push(comparison(this.#table, column, operator, value)); return this; }
  eq(column, value) { return this.#where(column, "eq", value); }
  neq(column, value) { return this.#where(column, "neq", value); }
  gt(column, value) { return this.#where(column, "gt", value); }
  gte(column, value) { return this.#where(column, "gte", value); }
  lt(column, value) { return this.#where(column, "lt", value); }
  lte(column, value) { return this.#where(column, "lte", value); }
  is(column, value) { return this.#where(column, "is", value); }
  in(column, values) { return this.#where(column, "in", values); }
  like(column, value) { return this.#where(column, "like", value); }
  ilike(column, value) { return this.#where(column, "ilike", value); }
  not(column, operator, value) {
    const filter = comparison(this.#table, column, operator, value);
    this.#filters.push({ sql: `NOT (${filter.sql})`, values: filter.values });
    return this;
  }
  or(text) { this.#filters.push(parseFilters(this.#table, text)); return this; }
  order(column, { ascending = true, nullsFirst = !ascending } = {}) {
    const { nullable } = columnOf(this.#table, column);
    if (nullable) this.#orders.push(`\`${column}\` IS NULL ${nullsFirst ? "DESC" : "ASC"}`);
    this.#orders.push(`\`${column}\` ${ascending ? "ASC" : "DESC"}`);
    return this;
  }
  limit(count) { this.#limit = Math.max(0, Math.trunc(Number(count))); return this; }
  range(from, to) { this.#offset = Math.max(0, Math.trunc(Number(from))); return this.limit(to - from + 1); }
  single() { this.#single = "one"; return this; }
  maybeSingle() { this.#single = "maybe"; return this; }

  #access() {
    if (!this.#member) return { sql: "1=1", values: [] };
    const allowed = this.#action === "select"
      ? Object.hasOwn(MEMBER_READ, this.#table)
      : this.#action === "update" && Object.hasOwn(MEMBER_EDIT, this.#table)
        && Object.keys(this.#rows[0]).every((name) => MEMBER_EDIT[this.#table].includes(name));
    if (!allowed) throw new RuleError(`permission denied for table ${this.#table}`, "42501");
    const sql = MEMBER_READ[this.#table];
    return { sql, values: sql.includes("?") ? [this.#member] : [] };
  }

  #condition() {
    const all = [this.#access(), ...this.#filters];
    return { sql: all.map((filter) => `(${filter.sql})`).join(" AND "), values: all.flatMap((filter) => filter.values) };
  }

  #pick(row) {
    if (!this.#columns || this.#columns.includes("*")) return row;
    return Object.fromEntries(this.#columns.map((name) => [name, row[name]]));
  }

  async #read() {
    const where = this.#condition();
    if (this.#columns) for (const name of this.#columns) if (name !== "*") columnOf(this.#table, name);
    const count = this.#count
      ? Number((await this.#db.read(`SELECT COUNT(*) AS total FROM \`${this.#table}\` WHERE ${where.sql}`, where.values))[0].total) : null;
    if (this.#head) return { rows: null, count };
    const names = !this.#columns || this.#columns.includes("*") ? "*" : this.#columns.map((name) => `\`${name}\``).join(",");
    const order = this.#orders.length ? ` ORDER BY ${this.#orders.join(",")}` : "";
    const page = !Number.isFinite(this.#limit) ? "" : ` LIMIT ${this.#limit} OFFSET ${this.#offset}`;
    const rows = await this.#db.read(`SELECT ${names} FROM \`${this.#table}\` WHERE ${where.sql}${order}${page}`, where.values);
    return { rows: rows.map((row) => decodeRow(this.#table, row)), count };
  }

  async #upsertRow(connection, input) {
    const conflict = this.#conflict.map((name) => comparison(this.#table, name, "eq", input[name] ?? null));
    const find = () => oneOf(connection, this.#table, conflict.map((part) => part.sql).join(" AND "), conflict.flatMap((part) => part.values), "FOR UPDATE");
    const current = await find();
    if (current) return this.#ignore ? null : updateRow(connection, this.#table, current, input);
    try { return await insertRow(connection, this.#table, input); }
    catch (error) {
      const raced = isDuplicate(error) ? await find() : null;
      if (!raced) throw error;
      return this.#ignore ? null : updateRow(connection, this.#table, raced, input);
    }
  }

  async #write() {
    this.#access();
    return this.#db.transaction(async (connection) => {
      const saved = [];
      if (this.#action === "insert") for (const row of this.#rows) saved.push(await insertRow(connection, this.#table, row));
      else if (this.#action === "upsert") {
        for (const row of this.#rows) { const value = await this.#upsertRow(connection, row); if (value) saved.push(value); }
      } else {
        if (this.#filters.length === 0) throw new RuleError(`${this.#action.toUpperCase()} requires a WHERE clause`, "21000");
        const where = this.#condition();
        const rows = (await records(connection, `SELECT * FROM \`${this.#table}\` WHERE ${where.sql} FOR UPDATE`, where.values))
          .map((row) => decodeRow(this.#table, row));
        if (this.#action === "update") for (const row of rows) saved.push(await updateRow(connection, this.#table, row, this.#rows[0]));
        else {
          if (rows.length > 0) assertDeletable(this.#table);
          await connection.execute(`DELETE FROM \`${this.#table}\` WHERE ${where.sql}`, where.values);
          saved.push(...rows);
        }
      }
      return { rows: this.#columns ? saved.map((row) => this.#pick(row)) : null, count: null };
    });
  }

  async run() {
    try {
      const { rows, count } = this.#action === "select" ? await this.#read() : await this.#write();
      if (!this.#single || rows === null) return { data: rows, error: null, count, status: 200, statusText: "OK" };
      if (rows.length === 1 || (rows.length === 0 && this.#single === "maybe")) return { data: rows[0] ?? null, error: null, count, status: 200, statusText: "OK" };
      throw new RuleError("JSON object requested, multiple (or no) rows returned", "PGRST116");
    } catch (error) {
      return { data: null, error: failure(error), count: null, status: 400, statusText: "Bad Request" };
    }
  }
}

// Awaiting the builder runs it, exactly as the site's existing code expects.
Reflect.defineProperty(Query.prototype, AWAITED, {
  value(resolve, reject) { return this.run().then(resolve, reject); },
});

/** `member` null is the trusted server; otherwise only that member's own data is reachable. */
export function dataClient(db, member = null) {
  return {
    from: (table) => new Query(db, member, table),
    async rpc(name, input = {}) {
      const operations = member ? memberOperations : serverOperations;
      try {
        if (!Object.hasOwn(operations, name)) throw new RuleError(`permission denied for function ${name}`, "42501");
        return { data: await db.transaction((connection) => operations[name]({ connection, userId: member }, input)), error: null };
      } catch (error) { return { data: null, error: failure(error) }; }
    },
  };
}
