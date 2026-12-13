import { migrate, openDatabase } from "./database.ts";

const email = process.argv[2]?.trim().toLowerCase();
const connectionString = process.env.DATABASE_URL;
if (!connectionString || !email) {
  throw new Error("Set DATABASE_URL and run: npm run make-admin -- email@example.com");
}

const database = openDatabase(connectionString);
try {
  await migrate(database);
  const { rowCount } = await database.query(
    `UPDATE "user" SET role = 'admin'
     WHERE lower(btrim(email)) = $1 AND password_hash IS NOT NULL`,
    [email],
  );
  if (rowCount !== 1) throw new Error("Register that email before making it an admin.");
  console.log(`Admin access granted to ${email}`);
} finally {
  await database.end();
}
