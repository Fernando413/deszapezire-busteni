import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { stripDiacritics, searchKey } from "@snow/shared/text";
import { priorityFor, toStreet, toStreets } from "../scripts/lib/streets.js";

const way = (tags, points = [[45.41, 25.53], [45.42, 25.54]]) => ({
  type: "way", id: 1, tags, geometry: points.map(([lat, lon]) => ({ lat, lon })),
});

test("stripDiacritics removes all Romanian diacritics", () => {
  assert.equal(stripDiacritics("\u0102\u00c2\u00ce\u0218\u021a \u0103\u00e2\u00ee\u0219\u021b \u015f\u0163"), "AAIST aaist st");
  assert.equal(searchKey("  Strada   F\u00e2nt\u00e2nii "), "strada fantanii");
});

test("priorityFor: main roads P1, named local streets P2, rest P3", () => {
  assert.equal(priorityFor("trunk", "DN1"), 1);
  assert.equal(priorityFor("tertiary", null), 1);
  assert.equal(priorityFor("residential", "Strada Apelor"), 2);
  assert.equal(priorityFor("residential", null), 3);
  assert.equal(priorityFor("service", "Aleea X"), 3);
});

test("toStreet builds a GeoJSON LineString in lon,lat order without diacritics", () => {
  const s = toStreet(way({ highway: "residential", name: "Strada Co\u0219tilei" }));
  assert.equal(s.name, "Strada Costilei");
  assert.equal(s.nameKey, "strada costilei");
  assert.equal(s.priority, 2);
  assert.deepEqual(s.geometry.coordinates[0], [25.53, 45.41]);
});

test("toStreet skips driveways, parking aisles, areas, foot paths and broken geometry", () => {
  assert.equal(toStreet(way({ highway: "service", service: "driveway" })), null);
  assert.equal(toStreet(way({ highway: "service", service: "parking_aisle" })), null);
  assert.equal(toStreet(way({ highway: "living_street", area: "yes" })), null);
  assert.equal(toStreet(way({ highway: "footway" })), null);
  assert.equal(toStreet(way({ highway: "residential" }, [[45.41, 25.53]])), null);
});

test("the saved Busteni data produces streets of every priority", () => {
  const raw = JSON.parse(fs.readFileSync(new URL("../data/osm/busteni-roads.json", import.meta.url), "utf8"));
  const streets = toStreets(raw);
  assert.ok(streets.length > 300);
  for (const p of [1, 2, 3]) assert.ok(streets.some((s) => s.priority === p), `no P${p} streets`);
  assert.ok(streets.every((s) => !s.name || /^[\x20-\x7e]+$/.test(s.name)), "names must be plain ASCII");
});
