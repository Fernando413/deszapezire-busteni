import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createPool, withTransaction } from "@snow/shared/db";

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "migrations");

// Applies every migration file not yet recorded, in name order, each in its own transaction
export async function migrate(pool) {
  await pool.query(`create schema if not exists app;
    create table if not exists app.schema_migrations (
      name text primary key,
      applied_at timestamptz not null default now()
    )`);
  const done = new Set((await pool.query("select name from app.schema_migrations")).rows.map((r) => r.name));
  const files = fs.readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort();
  const applied = [];
  for (const file of files) {
    if (done.has(file)) continue;
    const sql = fs.readFileSync(path.join(DIR, file), "utf8");
    await withTransaction(pool, async (client) => {
      await client.query(sql);
      await client.query("insert into app.schema_migrations (name) values ($1)", [file]);
    });
    applied.push(file);
  }
  return applied;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let pool;
  try {
    pool = createPool();
    const applied = await migrate(pool);
    console.log(applied.length ? `Applied: ${applied.join(", ")}` : "Database is up to date");
  } catch (err) {
    console.error("Migration failed:", err.message);
    process.exitCode = 1;
  } finally {
    await pool?.end();
  }
}
