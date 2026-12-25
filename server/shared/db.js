import pg from "pg";
import { loadDbConfig } from "./config.js";

// app = our tables, extensions = PostGIS on Supabase; sent once when each connection opens
const SEARCH_PATH = "-c search_path=app,extensions,public";

export function createPool(options = {}) {
  return new pg.Pool({ ...loadDbConfig(), options: SEARCH_PATH, max: 5, ...options });
}

// Runs fn inside a transaction; rolls back on any error
export async function withTransaction(pool, fn) {
  const client = await pool.connect();
  try {
    await client.query("begin");
    const result = await fn(client);
    await client.query("commit");
    return result;
  } catch (err) {
    await client.query("rollback");
    throw err;
  } finally {
    client.release();
  }
}
