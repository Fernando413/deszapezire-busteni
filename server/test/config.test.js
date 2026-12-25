import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadDbConfig, ConfigError } from "@snow/shared/config";

const URL_OK = "postgresql://u:p@db.example.com:5432/postgres";

test("missing DATABASE_URL fails with a clear message", () => {
  assert.throws(() => loadDbConfig({}), (e) => e instanceof ConfigError && /DATABASE_URL/.test(e.message));
});

test("sslmode in the URL is rejected", () => {
  assert.throws(() => loadDbConfig({ DATABASE_URL: URL_OK + "?sslmode=require", DB_SSL: "off" }), /sslmode/);
});

test("SSL on requires an existing CA file", () => {
  assert.throws(() => loadDbConfig({ DATABASE_URL: URL_OK }), /DB_SSL_CA/);
  assert.throws(() => loadDbConfig({ DATABASE_URL: URL_OK, DB_SSL_CA: "nu-exista.crt" }), /not found/);
});

test("valid CA file gives strict certificate checking", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cfg-"));
  fs.writeFileSync(path.join(dir, "ca.crt"), "CERT");
  const cfg = loadDbConfig({ DATABASE_URL: URL_OK, DB_SSL_CA: "ca.crt" }, dir);
  assert.deepEqual(cfg.ssl, { ca: "CERT", rejectUnauthorized: true });
});

test("DB_SSL=off disables SSL for a local database", () => {
  assert.equal(loadDbConfig({ DATABASE_URL: URL_OK, DB_SSL: "off" }).ssl, false);
});
