import { createPool } from "mysql2/promise";
import { databaseConfig } from "./config.mjs";

const RETRYABLE = new Set(["ER_LOCK_DEADLOCK", "ER_CHECKREAD"]);

export function openDatabase(env) {
  const pool = createPool(databaseConfig(env));
  // Hosting defaults differ: always UTC, and never silently truncate a value.
  pool.pool.on("connection", (connection) => {
    connection.query("SET time_zone='+00:00', SESSION sql_mode='STRICT_TRANS_TABLES,NO_ENGINE_SUBSTITUTION'");
    connection.query("SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED");
  });
  async function attempt(operation) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const value = await operation(connection);
      await connection.commit();
      return value;
    } catch (error) {
      // Retain the original error if a lost connection also prevents rollback.
      try { await connection.rollback(); } catch { /* The connection is released below. */ }
      throw error;
    } finally { connection.release(); }
  }
  return {
    async read(statement, values = []) { return (await pool.execute(statement, values))[0]; },
    /** The whole operation repeats after a deadlock, so it must only touch this database. */
    async transaction(operation) {
      for (let tries = 1; ; tries += 1) {
        try { return await attempt(operation); }
        catch (error) { if (tries >= 4 || !RETRYABLE.has(error?.code)) throw error; }
      }
    },
    /** Several statements on one connection, for the installer. */
    async withConnection(operation) {
      const connection = await pool.getConnection();
      try { return await operation(connection); } finally { connection.release(); }
    },
    async close() { await pool.end(); },
  };
}

export async function records(connection, statement, values = []) {
  const [rows] = await connection.execute(statement, values);
  if (!Array.isArray(rows)) throw new Error("Expected database rows");
  return rows;
}

export function isDuplicate(error) {
  return error !== null && typeof error === "object" && error.code === "ER_DUP_ENTRY";
}
