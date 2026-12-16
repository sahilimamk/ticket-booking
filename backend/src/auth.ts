import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import type { Pool } from "pg";
import { HttpError } from "./errors.ts";
import { checkPassword } from "./passwords.ts";
import type { User } from "./users.ts";
import { isId } from "./validation.ts";

const tokenScope = "ticket-booking";

function createSession(user: User, secret: string) {
  const token = jwt.sign({}, secret, {
    algorithm: "HS256", subject: user.id, issuer: tokenScope, audience: tokenScope, expiresIn: "8h",
  });
  return { user, token };
}

export async function logIn(database: Pool, secret: string, body: unknown) {
  const input = (body ?? {}) as Record<string, unknown>;
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const password = input.password;
  const invalidCredentials = new HttpError(401, "BAD_CREDENTIALS", "Email or password is incorrect.");
  if (!email || email.length > 254 || email.includes("\0") || typeof password !== "string" || password.length > 128) {
    throw invalidCredentials;
  }

  const { rows } = await database.query<User & { password_hash: string | null }>(
    'SELECT id, name, email, role, password_hash FROM "user" WHERE lower(btrim(email)) = $1',
    [email],
  );
  const account = rows[0];
  const correctPassword = await checkPassword(password, account?.password_hash);
  if (!account || !correctPassword) throw invalidCredentials;

  const { id, name, email: accountEmail, role } = account;
  return createSession({ id, name, email: accountEmail, role }, secret);
}

export async function signInAsSampleCustomer(database: Pool, secret: string, body: unknown) {
  const account = (body as { account?: unknown } | null)?.account;
  if (account !== 1 && account !== 2) {
    throw new HttpError(400, "INVALID_SAMPLE_ACCOUNT", "Choose Sample Customer 1 or Sample Customer 2.");
  }

  const { rows } = await database.query<User>(
    'SELECT id, name, email, role FROM "user" WHERE sample_slot = $1',
    [account],
  );
  if (!rows[0]) throw new HttpError(503, "SAMPLE_ACCOUNT_UNAVAILABLE", "This sample account is unavailable.");
  return createSession(rows[0], secret);
}

export function requireUser(database: Pool, secret: string): RequestHandler {
  return async (request, response, next) => {
    const unauthorized = new HttpError(401, "UNAUTHENTICATED", "Please sign in to continue.");
    const token = /^Bearer (\S+)$/i.exec(request.header("authorization") ?? "")?.[1];
    if (!token) throw unauthorized;

    let id: string | undefined;
    try {
      const claims = jwt.verify(token, secret, {
        algorithms: ["HS256"], issuer: tokenScope, audience: tokenScope,
      });
      if (typeof claims !== "string") id = claims.sub;
    } catch {
      throw unauthorized;
    }
    if (!isId(id)) throw unauthorized;

    const { rows } = await database.query<User>('SELECT id, name, email, role FROM "user" WHERE id = $1', [id]);
    if (!rows[0]) throw unauthorized;
    response.locals.user = rows[0];
    next();
  };
}

export const requireAdmin: RequestHandler = (_request, response, next) => {
  if (response.locals.user?.role !== "admin") {
    throw new HttpError(403, "FORBIDDEN", "An admin account is required.");
  }
  next();
};
