import assert from "node:assert/strict";
import { test } from "node:test";
import { startTestApp } from "./database.ts";

const signup = { name: "Isha", email: "isha@example.test", password: "password-for-tests" };
type Registered = { user: { id: string; email: string; role: string; name: string } };

test("registration creates a customer with a normalized email and a private password hash", async (t) => {
  const { request, database } = await startTestApp(t);
  const result = await request<Registered>("POST", "/api/auth/register", {
    ...signup, email: " ISHA@EXAMPLE.TEST ", role: "admin",
  });

  assert.equal(result.status, 201);
  const { user } = result.body;
  assert.deepEqual(user, { id: user.id, name: "Isha", email: "isha@example.test", role: "customer" });
  const { rows } = await database.query<{ password_hash: string }>('SELECT password_hash FROM "user" WHERE id = $1', [user.id]);
  assert.match(rows[0].password_hash, /^[a-f0-9]{32}:[a-f0-9]{128}$/);
  assert.notEqual(rows[0].password_hash, signup.password);
});

test("registration rejects bad input and duplicates without adding accounts", async (t) => {
  const { request, database } = await startTestApp(t);
  assert.equal((await request("POST", "/api/auth/register", { ...signup, password: "short" })).status, 400);
  assert.equal((await request("POST", "/api/auth/register", { ...signup, name: "" })).status, 400);

  const duplicates = await Promise.all([signup.email, "ISHA@EXAMPLE.TEST"].map((email) =>
    request("POST", "/api/auth/register", { ...signup, email })));
  assert.deepEqual(duplicates.map(({ status }) => status).sort(), [201, 409]);
  assert.equal((await database.query('SELECT id FROM "user" WHERE sample_slot IS NULL')).rowCount, 1);
});
