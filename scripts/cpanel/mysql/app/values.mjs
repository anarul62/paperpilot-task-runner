import { randomUUID } from "node:crypto";
import { TABLES } from "./schema.mjs";

/** A business rule refused the operation; its message is safe to show. */
export class RuleError extends Error {
  constructor(message, code = "P0001") { super(message); this.name = "RuleError"; this.code = code; }
}

export function tableOf(name) {
  const table = Object.hasOwn(TABLES, name) ? TABLES[name] : undefined;
  if (!table) throw new RuleError(`Unknown table ${name}`, "42P01");
  return table;
}

export function columnOf(tableName, column) {
  const { columns } = tableOf(tableName);
  if (!Object.hasOwn(columns, column)) throw new RuleError(`Unknown column ${tableName}.${column}`, "42703");
  return columns[column];
}

/** ISO text (any offset) to UTC DATETIME(6), keeping microseconds. */
export function toSqlTime(value) {
  const text = value instanceof Date ? value.toISOString() : String(value);
  const time = Date.parse(text);
  if (!Number.isFinite(time)) throw new RuleError("Invalid date", "22007");
  const fraction = /\.(\d{1,6})/.exec(text)?.[1]?.padEnd(6, "0") ?? "000000";
  return `${new Date(time).toISOString().slice(0, 19).replace("T", " ")}.${fraction}`;
}

function fromSqlTime(text) {
  const [day, clock = "00:00:00"] = text.split(" ");
  return `${day}T${clock.replace(/\.?0+$/, (zeros) => (clock.includes(".") ? "" : zeros))}+00:00`;
}

export function encode(tableName, column, value) {
  const { type } = columnOf(tableName, column);
  if (value === null || value === undefined) return null;
  switch (type) {
    case "ts": return toSqlTime(value);
    case "date": return String(value).slice(0, 10);
    case "json": return JSON.stringify(value);
    case "bool": return value === true || value === "true" || value === 1 ? 1 : 0;
    case "numeric": case "integer": case "bigint": {
      const number = String(value);
      if (number.trim() === "" || !Number.isFinite(Number(number))) throw new RuleError("Invalid number", "22P02");
      return number;
    }
    default: return typeof value === "object" ? JSON.stringify(value) : String(value);
  }
}

export function decodeRow(tableName, row) {
  const { columns } = tableOf(tableName);
  const result = {};
  for (const [name, value] of Object.entries(row)) {
    if (!Object.hasOwn(columns, name)) continue;
    const { type } = columns[name];
    if (value === null) result[name] = null;
    else if (type === "ts") result[name] = fromSqlTime(value);
    else if (type === "json") result[name] = JSON.parse(value);
    else if (type === "bool") result[name] = Number(value) === 1;
    else if (type === "numeric" || type === "integer" || type === "bigint") result[name] = Number(value);
    else result[name] = value;
  }
  return result;
}

export const isoNow = () => new Date().toISOString();
export const dayStart = (now = new Date()) => `${now.toISOString().slice(0, 10)}T00:00:00.000Z`;
export const ms = (value) => Date.parse(value);

/** Fill the same defaults the original schema declares. Sequences need the open transaction. */
export async function withDefaults(tableName, input, nextValue) {
  const row = { ...input };
  for (const [name, column] of Object.entries(tableOf(tableName).columns)) {
    if (row[name] !== undefined || !column.default) continue;
    const { fn, value } = column.default;
    if (fn === "now") row[name] = isoNow();
    else if (fn === "today") row[name] = isoNow().slice(0, 10);
    else if (fn === "uuid") row[name] = randomUUID();
    else if (fn === "uid" || fn === "ticket") row[name] = await nextValue(fn);
    else row[name] = structuredClone(value);
  }
  return row;
}
