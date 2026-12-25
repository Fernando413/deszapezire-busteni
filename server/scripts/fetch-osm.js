import fs from "node:fs";
import path from "node:path";
import { stripDiacritics } from "@snow/shared/text";
import { ALLOWED_HIGHWAYS } from "./lib/streets.js";

// Busteni administrative boundary: OSM relation 10694433 -> Overpass area id 3600000000 + 10694433
const AREA_ID = 3610694433;
const OUT = path.resolve("data/osm/busteni-roads.json");
const QUERY = `[out:json][timeout:90];
area(id:${AREA_ID})->.a;
way["highway"~"^(${ALLOWED_HIGHWAYS.join("|")})$"](area.a);
out tags geom;`;

const res = await fetch("https://overpass-api.de/api/interpreter", {
  method: "POST",
  headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "busteni-snow-import/1.0" },
  body: new URLSearchParams({ data: QUERY }),
  signal: AbortSignal.timeout(120_000),
});
if (!res.ok) {
  console.error(`Overpass error ${res.status}: ${(await res.text()).slice(0, 200)}`);
  process.exit(1);
}
const data = await res.json();
const ways = (data.elements || []).filter((e) => e.type === "way");
if (ways.length === 0) {
  console.error("Overpass returned no roads; file not overwritten");
  process.exit(1);
}
// Keep only the fields we use; names are stored without diacritics
const KEEP = ["highway", "service", "area"];
const slim = ways.map((w) => {
  const tags = Object.fromEntries(KEEP.filter((k) => w.tags?.[k]).map((k) => [k, w.tags[k]]));
  if (w.tags?.name) tags.name = stripDiacritics(w.tags.name);
  return { type: "way", id: w.id, tags, geometry: w.geometry.map(({ lat, lon }) => ({ lat, lon })) };
});
const source = { attribution: "(c) OpenStreetMap contributors, ODbL", timestamp: data.osm3s?.timestamp_osm_base };
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify({ source, elements: slim }));
console.log(`Saved ${ways.length} roads to ${path.relative(process.cwd(), OUT)}`);
