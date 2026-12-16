import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { migrate, transaction } from "../src/database.ts";
import { testDatabase } from "./database.ts";

test("migrations preserve original rows and can run again", async (t) => {
  const { database, close } = await testDatabase(false);
  t.after(close);
  await database.query(await readFile(new URL("../schema.sql", import.meta.url), "utf8"));
  await database.query(`INSERT INTO "user" (name, email) VALUES ('Leena', 'leena@example.test')`);
  await database.query(`INSERT INTO event (title, starts_at, capacity) VALUES ('Old event', '2035-04-01T18:00:00Z', 8)`);
  await database.query("INSERT INTO bookings (user_id, event_id, ticket_count) VALUES (1, 1, 2)");

  await Promise.all([migrate(database), migrate(database)]);
  assert.equal((await database.query("SELECT name FROM migrations")).rowCount, 5);
  const { rows } = await database.query(
    `SELECT e.code, e.seats_available, b.ticket_count, b.status, b.total_minor
     FROM event e JOIN bookings b ON b.event_id = e.id`,
  );
  assert.deepEqual(rows, [{
    code: "EVENT-1", seats_available: 6, ticket_count: 2, status: "confirmed", total_minor: null,
  }]);
  assert.equal((await database.query('SELECT role FROM "user" WHERE id = 1')).rows[0].role, "customer");
});

test("a database failure rolls back earlier writes in the same transaction", async (t) => {
  const { database, close } = await testDatabase();
  t.after(close);
  await assert.rejects(transaction(database, async (connection) => {
    await connection.query(`INSERT INTO "user" (name, email) VALUES ('Leena', 'leena@example.test')`);
    await connection.query("INSERT INTO event (title, starts_at, capacity) VALUES (NULL, now(), 1)");
  }), { code: "23502" });
  assert.equal((await database.query('SELECT id FROM "user" WHERE email = $1', ["leena@example.test"])).rowCount, 0);
});
