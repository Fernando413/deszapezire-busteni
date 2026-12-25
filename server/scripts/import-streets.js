import fs from "node:fs";
import path from "node:path";
import { createPool, withTransaction } from "@snow/shared/db";
import { toStreets } from "./lib/streets.js";

const SEGMENT_MAX_M = 50;
const file = path.resolve("data/osm/busteni-roads.json");
const streets = toStreets(JSON.parse(fs.readFileSync(file, "utf8")));

let pool;
try {
  pool = createPool();
  const result = await withTransaction(pool, async (db) => {
    await db.query("truncate app.streets restart identity cascade");

    // One round trip: the whole list goes in as a JSON array
    await db.query(
      `insert into app.streets (osm_id, name, name_key, highway, priority, geom, length_m)
       select (r->>'osmId')::bigint, r->>'name', r->>'nameKey', r->>'highway', (r->>'priority')::smallint,
              g.geom, ST_Length(g.geom::geography)
       from jsonb_array_elements($1::jsonb) r
       cross join lateral (select ST_SetSRID(ST_GeomFromGeoJSON(r->'geometry'), 4326) as geom) g`,
      [JSON.stringify(streets)],
    );

    // Cut every street into n equal pieces of at most SEGMENT_MAX_M meters.
    // Cutting happens in UTM 35N (EPSG:32635, meters), so equal fractions mean equal lengths.
    await db.query(
      `insert into app.segments (street_id, seq, geom, length_m)
       select s.id, i, piece, ST_Length(piece::geography)
       from (select id, ST_Transform(geom, 32635) as utm, greatest(1, ceil(length_m / $1))::int as n from app.streets) s
       cross join lateral generate_series(0, s.n - 1) as i
       cross join lateral (select ST_Transform(ST_LineSubstring(s.utm, i::float8 / s.n, (i + 1)::float8 / s.n), 4326) as piece) p`,
      [SEGMENT_MAX_M],
    );

    return (await db.query(
      `select (select count(*) from app.streets)::int as streets,
              (select count(*) from app.segments)::int as segments,
              (select round((sum(length_m) / 1000)::numeric, 1) from app.streets) as km`,
    )).rows[0];
  });
  console.log(`Imported ${result.streets} streets, ${result.segments} segments, ${result.km} km`);
} catch (err) {
  console.error("Import failed:", err.message);
  process.exitCode = 1;
} finally {
  await pool?.end();
}
