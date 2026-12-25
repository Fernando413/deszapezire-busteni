import fs from "node:fs";
import path from "node:path";

export class ConfigError extends Error {}

function required(env, name) {
  const value = env[name];
  if (!value || !value.trim()) throw new ConfigError(`Missing environment variable ${name} (see .env.example)`);
  return value.trim();
}

// Reads and validates database settings; fails fast with a clear message
export function loadDbConfig(env = process.env, cwd = process.cwd()) {
  const url = new URL(required(env, "DATABASE_URL"));
  if (url.searchParams.has("sslmode")) {
    throw new ConfigError("Remove ?sslmode=... from DATABASE_URL; SSL is configured through DB_SSL_CA");
  }
  const sslOff = (env.DB_SSL || "on").toLowerCase() === "off";
  let ssl = false;
  if (!sslOff) {
    const caPath = path.resolve(cwd, required(env, "DB_SSL_CA"));
    if (!fs.existsSync(caPath)) throw new ConfigError(`SSL certificate not found: ${caPath}`);
    ssl = { ca: fs.readFileSync(caPath, "utf8"), rejectUnauthorized: true };
  }
  return { connectionString: url.toString(), ssl };
}
