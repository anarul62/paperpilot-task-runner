import { createPool } from "mysql2/promise";
import { databaseConfig } from "./config.mjs";

export function openDatabase(env) {
  const pool = createPool(databaseConfig(env));
  return {
    async read(statement, values = []) {
      const connection = await pool.getConnection();
      try {
        await connection.query("SET time_zone = '+00:00'");
        const [rows] = await connection.execute(statement, values);
        return rows;
      } finally { connection.release(); }
    },
    async transaction(operation) {
      const connection = await pool.getConnection();
      try {
        await connection.query("SET time_zone = '+00:00'");
        await connection.query("SET TRANSACTION ISOLATION LEVEL READ COMMITTED");
        await connection.beginTransaction();
        const value = await operation(connection);
        await connection.commit();
        return value;
      } catch (error) {
        // Retain the original error if a lost connection also prevents rollback.
        try { await connection.rollback(); } catch { /* The connection is released below. */ }
        throw error;
      } finally { connection.release(); }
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