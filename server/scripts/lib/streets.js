import { stripDiacritics, searchKey } from "@snow/shared/text";

export const ALLOWED_HIGHWAYS = ["trunk", "primary", "secondary", "tertiary", "unclassified", "residential", "living_street", "service"];
const SKIPPED_SERVICE = new Set(["driveway", "parking_aisle"]);

// P1 = main roads, P2 = named local streets, P3 = everything else
export function priorityFor(highway, name) {
  if (["trunk", "primary", "secondary", "tertiary"].includes(highway)) return 1;
  if (name && ["residential", "unclassified", "living_street"].includes(highway)) return 2;
  return 3;
}

// Converts one Overpass way into a street record, or null if it should be skipped
export function toStreet(way) {
  const tags = way.tags || {};
  if (!ALLOWED_HIGHWAYS.includes(tags.highway)) return null;
  if (tags.highway === "service" && SKIPPED_SERVICE.has(tags.service)) return null;
  if (tags.area === "yes" || !Array.isArray(way.geometry) || way.geometry.length < 2) return null;
  const name = tags.name ? stripDiacritics(tags.name).trim() : null;
  return {
    osmId: way.id,
    name,
    nameKey: name ? searchKey(name) : null,
    highway: tags.highway,
    priority: priorityFor(tags.highway, name),
    geometry: { type: "LineString", coordinates: way.geometry.map((p) => [p.lon, p.lat]) },
  };
}

export function toStreets(overpassJson) {
  return (overpassJson.elements || []).filter((e) => e.type === "way").map(toStreet).filter(Boolean);
}
