import { migrate, openDatabase } from "./database.ts";
import { HttpError } from "./errors.ts";
import { createEvent } from "./events.ts";
import { hashPassword } from "./passwords.ts";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("Set DATABASE_URL before running the seed.");

const hosted = process.argv.includes("--hosted");
const adminPassword = hosted ? process.env.RENDER_ADMIN_PASSWORD ?? "" : "AdminDemo123!";
if (hosted && adminPassword.length < 32) {
  throw new Error("Set RENDER_ADMIN_PASSWORD to at least 32 characters.");
}

const adminAccount = { name: "Demo Admin", email: "admin@example.test", password: adminPassword, role: "admin" };
const customerAccount = {
  name: "Demo Customer", email: "customer@example.test", password: "CustomerDemo123!", role: "customer",
};
const accounts = hosted ? [adminAccount] : [adminAccount, customerAccount];
const events = [
  { code: "ROOFTOP-JAZZ", name: "Rooftop Jazz Sessions", venue: "The Terrace, Bengaluru", category: "concert", price: 1250, seatsAvailable: 42, daysAway: 4 },
  { code: "BUILD-IN-PUBLIC", name: "Build in Public", venue: "Civic Studio, Bengaluru", category: "conference", price: 500, seatsAvailable: 65, daysAway: 9 },
  { code: "CITY-DERBY", name: "The City Derby", venue: "Kanteerava Stadium, Bengaluru", category: "sports", price: 800, seatsAvailable: 0, daysAway: 12 },
  { code: "AFTER-HOURS", name: "After Hours", venue: "The Courtyard Theatre, Bengaluru", category: "theatre", price: 950, seatsAvailable: 18, daysAway: 16 },
  { code: "FOLK-AT-DUSK", name: "Folk at Dusk", venue: "Cubbon Park, Bengaluru", category: "concert", price: 0, seatsAvailable: 80, daysAway: 22 },
];

const database = openDatabase(connectionString);
try {
  await migrate(database);
  for (const { name, email, password, role } of accounts) {
    await database.query(
      `INSERT INTO "user" (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`,
      [name, email, await hashPassword(password), role],
    );
  }
  for (const { daysAway, ...event } of events) {
    const date = new Date();
    date.setUTCDate(date.getUTCDate() + daysAway);
    date.setUTCHours(13, 30, 0, 0);
    try {
      await createEvent(database, { ...event, startsAt: date.toISOString() });
    } catch (error) {
      if (!(error instanceof HttpError) || error.code !== "EVENT_CODE_TAKEN") throw error;
    }
  }
  console.log(hosted ? "Hosted admin and demo events are ready." : "Demo accounts and events are ready.");
} finally {
  await database.end();
}
