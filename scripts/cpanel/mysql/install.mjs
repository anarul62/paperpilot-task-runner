import { readFile } from "node:fs/promises";
import path from "node:path";

const VERSION = 1;

/** Statements end with a semicolon at the end of a line; the bundled files keep to that. */
export function statementsOf(sql) {
  return sql.split(/;\s*(?:\n|$)/).map((part) => part.replace(/^(?:\s*--[^\n]*(?:\n|$))+/, "").trim()).filter(Boolean);
}

/** Creates missing tables and starting settings once. Existing rows are never changed. */
export async function installDatabase(db, folder) {
  return db.withConnection(async (connection) => {
    const [[lock]] = await connection.query("SELECT GET_LOCK('rdxclub_install', 60) AS held");
    if (Number(lock.held) !== 1) throw new Error("Another copy is still preparing the database. Try again.");
    try {
      const [tables] = await connection.query("SHOW TABLES LIKE 'rdx\\_schema'");
      if (tables.length > 0) {
        const [done] = await connection.query("SELECT version FROM rdx_schema WHERE version=?", [VERSION]);
        if (done.length > 0) {
          for (const file of ["3_recent_winners.sql", "4_manual_game.sql"]) {
            for (const statement of statementsOf(await readFile(path.join(folder, file), "utf8"))) await connection.query(statement);
          }
          return false;
        }
      }
      for (const file of ["1_schema.sql", "2_data.sql", "3_recent_winners.sql", "4_manual_game.sql"]) {
        for (const statement of statementsOf(await readFile(path.join(folder, file), "utf8"))) await connection.query(statement);
      }
      return true;
    } finally { await connection.query("SELECT RELEASE_LOCK('rdxclub_install')"); }
  });
}
