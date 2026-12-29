import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { databaseConfig, assertSupportedNode } from "./config.mjs";

/** Only the simple DDL files owned by this package; no uploaded SQL execution. */
export function migrationStatements(sql) {
  if (/\/\*|DELIMITER|\bPROCEDURE\b|\bFUNCTION\b/i.test(sql)) throw new Error("Unsupported migration syntax");
  return sql.split("\n").filter((line) => !line.trim().startsWith("--")).join("\n")
    .split(";").map((statement) => statement.trim()).filter(Boolean);
}

export async function migrate(env) {
  const { createConnection } = await import("mysql2/promise");
  const connection = await createConnection(databaseConfig(env));
  let locked = false;
  try {
    const [locks] = await connection.execute("SELECT GET_LOCK('rdxclub_schema_migration',10) AS acquired");
    if (!Array.isArray(locks) || locks[0]?.acquired !== 1) throw new Error("Another migration is running");
    locked = true;
    await connection.execute(`CREATE TABLE IF NOT EXISTS rdx_schema_migrations (
      name VARCHAR(100) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
      checksum CHAR(64) CHARACTER SET ascii NOT NULL,
      status VARCHAR(12) NOT NULL,
      applied_at DATETIME(3) NULL
    ) ENGINE=InnoDB`);
    const directory = fileURLToPath(new URL("./migrations/", import.meta.url));
    const names = (await readdir(directory)).filter((name) => /^\d{3}_[a-z_]+\.sql$/.test(name)).toSorted();
    for (const name of names) {
      const sql = await readFile(resolve(directory, name), "utf8");
      const checksum = createHash("sha256").update(sql).digest("hex");
      const [rows] = await connection.execute("SELECT checksum,status FROM rdx_schema_migrations WHERE name=?", [name]);
      if (!Array.isArray(rows)) throw new Error("Invalid migration journal");
      const previous = rows[0];
      if (previous) {
        if (previous.checksum !== checksum || previous.status !== "complete") {
          throw new Error(`Migration ${name} changed or is incomplete; restore a clean database before retrying`);
        }
        continue;
      }
      // MySQL DDL implicitly commits. Record an unfinished installation before
      // executing any DDL, rather than pretending rollback can undo table creation.
      await connection.execute("INSERT INTO rdx_schema_migrations(name,checksum,status) VALUES (?,?,'started')", [name, checksum]);
      for (const statement of migrationStatements(sql)) await connection.execute(statement);
      await connection.execute("UPDATE rdx_schema_migrations SET status='complete',applied_at=CURRENT_TIMESTAMP(3) WHERE name=?", [name]);
    }
    return { complete: true, migrations: names.length };
  } finally {
    if (locked) await connection.execute("SELECT RELEASE_LOCK('rdxclub_schema_migration')").catch(() => undefined);
    await connection.end();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  assertSupportedNode(process.versions.node);
  if (process.loadEnvFile) {
    try { process.loadEnvFile(".env"); } catch (error) { if (error.code !== "ENOENT") throw error; }
  }
  migrate(process.env).then((result) => console.log(JSON.stringify(result))).catch(() => {
    console.error("MySQL migration failed. Check database access and the migration journal; no website release was performed.");
    process.exitCode = 1;
  });
}