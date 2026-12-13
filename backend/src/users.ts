import { randomBytes, scrypt } from "node:crypto";
import { promisify } from "node:util";
import type { Pool } from "pg";
import { HttpError } from "./errors.ts";

const deriveKey = promisify(scrypt);

export type User = { id: string; name: string; email: string; role: "customer" | "admin" };

export async function registerCustomer(database: Pool, body: unknown) {
  const input = (body ?? {}) as Record<string, unknown>;
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const password = input.password;

  if (!name || name.length > 100 || name.includes("\0")) {
    throw new HttpError(400, "INVALID_NAME", "Enter a name of 1–100 characters.");
  }
  if (email.length > 254 || !/^[^\s@\0]+@[^\s@\0]+\.[^\s@\0]+$/.test(email)) {
    throw new HttpError(400, "INVALID_EMAIL", "Enter a valid email address.");
  }
  if (typeof password !== "string" || password.length < 8 || password.length > 128) {
    throw new HttpError(400, "INVALID_PASSWORD", "Use a password of 8–128 characters.");
  }

  const salt = randomBytes(16).toString("hex");
  const key = (await deriveKey(password, salt, 64)) as Buffer;
  const hash = salt + ":" + key.toString("hex");
  const { rows } = await database.query<User>(
    `INSERT INTO "user" (name, email, password_hash)
     VALUES ($1, $2, $3) ON CONFLICT DO NOTHING
     RETURNING id, name, email, role`,
    [name, email, hash],
  );
  if (!rows[0]) {
    throw new HttpError(409, "EMAIL_TAKEN", "An account already uses that email.");
  }
  return rows[0];
}
