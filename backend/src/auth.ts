import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import type { Pool } from "pg";
import { HttpError } from "./errors.ts";
import { checkPassword } from "./passwords.ts";
import type { User } from "./users.ts";

const tokenScope = "ticket-booking";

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

  const { id, name, role } = account;
  const token = jwt.sign({}, secret, {
    algorithm: "HS256", subject: id, issuer: tokenScope, audience: tokenScope, expiresIn: "8h",
  });
  return { user: { id, name, email: account.email, role }, token };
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
    if (!id || !/^[1-9]\d{0,18}$/.test(id) || BigInt(id) > 9223372036854775807n) throw unauthorized;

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
