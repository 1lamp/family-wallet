
import "dotenv/config";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";

const dbHost = process.env["DB_HOST"];
const dbUser = process.env["DB_USER"];
const dbName = process.env["DB_NAME"];
const dbPassword = process.env["DB_PASSWORD"] ?? "";
const dbPort = Number(process.env["DB_PORT"] || "3306");

if (!dbHost || !dbUser || !dbName) {
  throw new Error(
    "Missing database configuration. Check your .env file.",
  );
}

const pool = mysql.createPool({
  host: dbHost,
  port: dbPort,
  user: dbUser,
  password: dbPassword,
  database: dbName,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  allowPublicKeyRetrieval: true,
});

export const db = drizzle(pool);

export { pool };