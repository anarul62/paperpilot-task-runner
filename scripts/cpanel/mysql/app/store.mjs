import { records } from "../database.mjs";
import { columnOf, decodeRow, encode, RuleError, tableOf, withDefaults } from "./values.mjs";
import { afterWrite, beforeWrite } from "./guards.mjs";

const quote = (name) => `\`${name}\``;

/** Rows of one table, decoded. `where` is trusted SQL text with ? values only. */
export async function rowsOf(connection, table, where, values = [], suffix = "") {
  tableOf(table);
  const rows = await records(connection, `SELECT * FROM ${quote(table)} WHERE ${where} ${suffix}`, values);
  return rows.map((row) => decodeRow(table, row));
}

export async function oneOf(connection, table, where, values = [], suffix = "") {
  return (await rowsOf(connection, table, where, values, `${suffix} `.replace(/^(.*?)(FOR UPDATE|LOCK IN SHARE MODE)?\s*$/, "$1 LIMIT 1 $2")))[0] ?? null;
}

export async function scalar(connection, sql, values = []) {
  const [row] = await records(connection, sql, values);
  return row ? Object.values(row)[0] : null;
}

export async function nextSequence(connection, name) {
  await connection.execute("UPDATE rdx_sequences SET value=LAST_INSERT_ID(value+1) WHERE name=?", [name]);
  const value = Number(await scalar(connection, "SELECT LAST_INSERT_ID() AS value"));
  if (!Number.isSafeInteger(value) || value < 1) throw new Error(`Sequence ${name} is not installed`);
  return value;
}

async function nextValue(connection, kind) {
  if (kind === "ticket") return `TKT-${String(await nextSequence(connection, "ticket")).padStart(6, "0")}`;
  for (;;) {
    const uid = String(await nextSequence(connection, "uid"));
    if (uid.length > 9) throw new RuleError("Member UID sequence is full");
    if (!await oneOf(connection, "app_accounts", "uid=?", [uid])) return uid;
  }
}

function primaryWhere(table, row) {
  const { primary } = tableOf(table);
  return { sql: primary.map((name) => `${quote(name)}=?`).join(" AND "), values: primary.map((name) => encode(table, name, row[name])) };
}

export async function insertRow(connection, table, input) {
  const row = await beforeWrite(connection, table, null, await withDefaults(table, input, (kind) => nextValue(connection, kind)));
  const names = Object.keys(row).filter((name) => row[name] !== undefined);
  for (const [name, column] of Object.entries(tableOf(table).columns)) {
    if (!column.nullable && (row[name] === null || (row[name] === undefined && column.type !== "bigint"))) {
      throw new RuleError(`null value in column "${name}" of relation "${table}" violates not-null constraint`, "23502");
    }
  }
  const [result] = await connection.execute(
    `INSERT INTO ${quote(table)} (${names.map(quote).join(",")}) VALUES (${names.map(() => "?").join(",")})`,
    names.map((name) => encode(table, name, row[name])));
  const { primary } = tableOf(table);
  if (primary.length === 1 && row[primary[0]] === undefined) row[primary[0]] = result.insertId;
  const key = primaryWhere(table, row);
  const saved = await oneOf(connection, table, key.sql, key.values);
  await afterWrite(connection, table, null, saved);
  return saved;
}

/** `old` must be the locked current row. */
export async function updateRow(connection, table, old, patch) {
  const wanted = Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined));
  const next = await beforeWrite(connection, table, old, { ...old, ...wanted });
  const names = Object.keys(next).filter((name) => name in wanted || next[name] !== old[name]);
  for (const name of names) {
    if (next[name] === null && !columnOf(table, name).nullable) {
      throw new RuleError(`null value in column "${name}" of relation "${table}" violates not-null constraint`, "23502");
    }
  }
  const key = primaryWhere(table, old);
  if (names.length > 0) {
    await connection.execute(`UPDATE ${quote(table)} SET ${names.map((name) => `${quote(name)}=?`).join(",")} WHERE ${key.sql}`,
      [...names.map((name) => encode(table, name, next[name])), ...key.values]);
  }
  const target = primaryWhere(table, next);
  const saved = await oneOf(connection, table, target.sql, target.values);
  await afterWrite(connection, table, old, saved);
  return saved;
}

export async function updateWhere(connection, table, where, values, patch) {
  const saved = [];
  for (const row of await rowsOf(connection, table, where, values, "FOR UPDATE")) saved.push(await updateRow(connection, table, row, patch));
  return saved;
}
