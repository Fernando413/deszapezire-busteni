import { createPool } from "@snow/shared/db";

// Quick connectivity test: server version, PostGIS version, imported data
let pool;
try {
  pool = createPool();
  const { rows } = await pool.query("select version() as pg, extensions.postgis_version() as postgis");
  console.log("PostgreSQL:", rows[0].pg.split(" ").slice(0, 2).join(" "));
  console.log("PostGIS:", rows[0].postgis);
  const t = await pool.query("select to_regclass('app.streets') is not null as ok");
  if (t.rows[0].ok) {
    const c = await pool.query(
      "select priority, count(*)::int as n, round((sum(length_m) / 1000)::numeric, 1) as km from app.streets group by priority order by priority",
    );
    for (const r of c.rows) console.log(`P${r.priority}: ${r.n} streets, ${r.km} km`);
  } else {
    console.log("Tables not created yet: run npm run db:migrate");
  }
} catch (err) {
  console.error("Connection failed:", err.message);
  process.exitCode = 1;
} finally {
  await pool?.end();
}
