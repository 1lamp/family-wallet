import "dotenv/config";
import mysql from "mysql2/promise";

const host = process.env["DB_HOST"];
const user = process.env["DB_USER"];
const database = process.env["DB_NAME"];
const password = process.env["DB_PASSWORD"] ?? "";
const port = Number(process.env["DB_PORT"] || "3306");

if (!host || !user || !database) {
  throw new Error("DB_HOST, DB_USER and DB_NAME must be set in .env.");
}
if (!/^[A-Za-z0-9_]+$/.test(database)) {
  throw new Error("DB_NAME may contain only English letters, numbers and underscores.");
}

const connection = await mysql.createConnection({ host, port, user, password, multipleStatements: false });
try {
  await connection.query("CREATE DATABASE IF NOT EXISTS `" + database + "` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
  console.log("Database \"" + database + "\" is ready (existing data was not dropped).");
} finally {
  await connection.end();
}
