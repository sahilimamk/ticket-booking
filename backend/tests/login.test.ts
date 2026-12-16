import assert from "node:assert/strict";
import { test } from "node:test";
import jwt from "jsonwebtoken";
import { startTestApp, testSecret } from "./database.ts";

const credentials = { name: "Ari", email: "ari@example.test", password: "password-for-tests" };
type Account = { user: { id: string; name: string; email: string; role: string } };
type Session = Account & { token: string };

test("login issues a token for the correct password and protects the account route", async (t) => {
  const { request, database } = await startTestApp(t);
  const signup = await request<Account>("POST", "/api/auth/register", credentials);
  assert.equal(signup.status, 201);

  const login = await request<Session>("POST", "/api/auth/login", {
    email: " ARI@EXAMPLE.TEST ", password: credentials.password,
  });
  assert.equal(login.status, 200);
  assert.deepEqual(login.body.user, signup.body.user);
  assert.equal(typeof login.body.token, "string");
  assert.deepEqual(await request<Account>("GET", "/api/auth/me", undefined, login.body.token), { status: 200, body: signup.body });

  await database.query('UPDATE "user" SET role = $1 WHERE id = $2', ["admin", signup.body.user.id]);
  const admin = await request<Account>("GET", "/api/auth/me", undefined, login.body.token);
  assert.equal(admin.body.user.role, "admin");
});

test("login treats unknown accounts and wrong passwords alike", async (t) => {
  const { request } = await startTestApp(t);
  await request("POST", "/api/auth/register", credentials);
  const wrong = await request("POST", "/api/auth/login", { ...credentials, password: "wrong-password" });
  const unknown = await request("POST", "/api/auth/login", { ...credentials, email: "unknown@example.test" });
  assert.equal(wrong.status, 401);
  assert.deepEqual(wrong, unknown);
});

test("one-click sign-in uses two distinct, repeatable customer accounts", async (t) => {
  const { request } = await startTestApp(t);
  const first = await request<Session>("POST", "/api/auth/sample", { account: 1 });
  const second = await request<Session>("POST", "/api/auth/sample", { account: 2 });
  const repeat = await request<Session>("POST", "/api/auth/sample", { account: 1 });

  assert.equal(first.status, 200);
  assert.equal(second.status, 200);
  assert.equal(repeat.status, 200);
  assert.notEqual(first.body.user.id, second.body.user.id);
  assert.deepEqual(first.body.user, repeat.body.user);
  for (const session of [first.body, second.body]) {
    assert.equal(session.user.role, "customer");
    const me = await request<Account>("GET", "/api/auth/me", undefined, session.token);
    assert.deepEqual(me, { status: 200, body: { user: session.user } });
    assert.equal((await request("GET", "/api/events/manage", undefined, session.token)).status, 403);
  }
  assert.equal((await request("POST", "/api/auth/sample", { account: "admin" })).status, 400);
  assert.equal((await request("POST", "/api/auth/sample", { email: credentials.email })).status, 400);
});

test("account lookup rejects missing, invalid and expired tokens", async (t) => {
  const { request } = await startTestApp(t);
  const expired = jwt.sign({}, testSecret, {
    algorithm: "HS256", subject: "1", issuer: "ticket-booking", audience: "ticket-booking", expiresIn: -1,
  });
  for (const token of [undefined, "invalid.token.value", expired]) {
    const result = await request("GET", "/api/auth/me", undefined, token);
    assert.equal(result.status, 401);
    assert.equal(result.body.error.code, "UNAUTHENTICATED");
  }
});
