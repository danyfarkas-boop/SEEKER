// Development post-merge setup only; publishing owns production schema changes.
import { readFile } from "node:fs/promises";
import pg from "pg";

if (process.env.REPLIT_DEPLOYMENT === "1" || process.env.NODE_ENV === "production") {
  throw new Error("This schema setup is development-only; use Publish for production.");
}
if (!process.env.DATABASE_URL) throw new Error("The beta development database is required.");

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
try {
  const schema = await readFile(new URL("../preview/beta-session-schema.sql", import.meta.url), "utf8");
  await pool.query(schema);
  console.log("Beta development session schema is ready.");
} finally {
  await pool.end();
}
