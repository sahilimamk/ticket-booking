import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import type { TestContext } from "node:test";
import pg from "pg";
import { createApp } from "../src/app.ts";
import { migrate } from "../src/database.ts";

export const testSecret = "test-only-secret-for-ticket-booking-1234567890";

export async function testDatabase(runMigrations = true) {
  const connectionString = process.env.TEST_DATABASE_URL;
  assert.ok(connectionString, "Set TEST_DATABASE_URL to a test database in backend/.env");

  const schema = `test_${randomUUID().replaceAll("-", "")}`;
  const owner = new pg.Pool({ connectionString, max: 1 });
  const database = new pg.Pool({ connectionString, options: `-c search_path=${schema}`, max: 8 });
  async function close() {
    await database.end();
    try { await owner.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`); }
    finally { await owner.end(); }
  }

  try {
    await owner.query(`CREATE SCHEMA ${schema}`);
    if (runMigrations) await migrate(database);
  } catch (error) {
    await close();
    throw error;
  }
  return { database, close };
}

export async function startTestApp(t: TestContext) {
  const { database, close } = await testDatabase();
  let now = new Date("2035-03-04T12:00:00Z");
  const server = createApp(database, testSecret, () => now).listen(0, "127.0.0.1");
  t.after(async () => {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await close();
  });
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const base = `http://127.0.0.1:${address.port}`;

  async function request<T = { error: { code: string; message: string } }>(
    method: string, path: string, body?: unknown, token?: string,
  ) {
    const response = await fetch(base + path, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, body: (response.status === 204 ? null : await response.json()) as T };
  }

  return { database, request, setClock: (value: string) => { now = new Date(value); } };
}

export async function signIn(
  request: Awaited<ReturnType<typeof startTestApp>>["request"],
  email: string,
) {
  const account = { name: "Test account", email, password: "password-for-tests" };
  const registered = await request<{ user: { id: string } }>("POST", "/api/auth/register", account);
  assert.equal(registered.status, 201);
  const login = await request<{ token: string }>("POST", "/api/auth/login", account);
  assert.equal(login.status, 200);
  return { id: registered.body.user.id, token: login.body.token };
}

export async function signInAdmin(app: Awaited<ReturnType<typeof startTestApp>>) {
  const admin = await signIn(app.request, "admin@example.test");
  await app.database.query('UPDATE "user" SET role = $1 WHERE id = $2', ["admin", admin.id]);
  return admin.token;
}
