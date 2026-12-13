import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const deriveKey = promisify(scrypt);

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const key = (await deriveKey(password, salt, 64)) as Buffer;
  return salt + ":" + key.toString("hex");
}

export async function checkPassword(password: string, hash?: string | null) {
  // Run scrypt for unknown accounts too, so it takes similar time to reject either login.
  const [salt, storedKey] = hash?.split(":") ?? ["0".repeat(32), "0".repeat(128)];
  const expected = Buffer.from(storedKey ?? "", "hex");
  const actual = (await deriveKey(password, salt, 64)) as Buffer;
  return Boolean(hash && expected.length === actual.length && timingSafeEqual(expected, actual));
}
