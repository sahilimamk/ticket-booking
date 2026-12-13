import { migrate, openDatabase } from "./database.ts";

const connection = process.env.DATABASE_URL;
if (!connection) throw new Error("Set DATABASE_URL in backend/.env.");
const pool = openDatabase(connection);
try {
  await migrate(pool);
  console.log("Database migrations applied.");
} finally {
  await pool.end();
}
