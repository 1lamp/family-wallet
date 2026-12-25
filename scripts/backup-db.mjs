import "dotenv/config";
import { spawnSync } from "node:child_process";
import { mkdirSync, openSync, closeSync } from "node:fs";
import { resolve } from "node:path";

for (const key of ["DB_HOST", "DB_USER", "DB_NAME"]) {
  if (!process.env[key]) throw new Error("Missing " + key + " in environment.");
}

const dir = resolve(process.env["BACKUP_DIR"] || "./backups");
mkdirSync(dir, { recursive: true, mode: 0o700 });
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const output = resolve(dir, "family-wallet-" + process.env["DB_NAME"] + "-" + stamp + ".sql");
const fd = openSync(output, "wx", 0o600);
const args = [
  "--host", process.env["DB_HOST"],
  "--port", process.env["DB_PORT"] || "3306",
  "--user", process.env["DB_USER"],
  "--single-transaction",
  "--no-tablespaces",
  "--routines",
  "--triggers",
  "--events",
  "--hex-blob",
  process.env["DB_NAME"],
];
const result = spawnSync(process.env["MYSQLDUMP_BIN"] || "mysqldump", args, {
  env: { ...process.env, MYSQL_PWD: process.env["DB_PASSWORD"] || "" },
  stdio: ["ignore", fd, "inherit"],
  windowsHide: true,
});
closeSync(fd);
if (result.error || result.status !== 0) {
  throw result.error || new Error("mysqldump failed with code " + result.status);
}
console.log("Database backup created: " + output);
