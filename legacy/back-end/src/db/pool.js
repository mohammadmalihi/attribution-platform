import pg from "pg";
import { env } from "../config/env.js";

const { Pool } = pg;

export const pool = new Pool({
  connectionString: env.databaseUrl,
  max: 10,
  idleTimeoutMillis: 30000,
});

pool.on("error", (error) => {
  console.error("Unexpected database pool error", error);
});

export function query(text, params) {
  return pool.query(text, params);
}

export async function checkConnection() {
  const result = await pool.query("SELECT 1 AS ok");
  return result.rows[0].ok === 1;
}
