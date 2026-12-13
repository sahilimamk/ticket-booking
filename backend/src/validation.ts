import { HttpError } from "./errors.ts";

export const seatLimit = 1_000_000_000;

export function invalidInput(message: string) {
  return new HttpError(400, "INVALID_INPUT", message);
}

export function isId(value: unknown): value is string {
  return typeof value === "string" && /^[1-9]\d{0,18}$/.test(value) && BigInt(value) <= 9223372036854775807n;
}

export function readId(value: unknown) {
  if (!isId(value)) throw invalidInput("Use a valid ID.");
  return value;
}

export function wholeNumber(value: unknown, label: string, minimum: number) {
  if (typeof value !== "number" || !Number.isInteger(value) || value < minimum || value > seatLimit) {
    throw invalidInput(`${label} must be a whole number between ${minimum} and ${seatLimit}.`);
  }
  return value;
}

export function requiredText(value: unknown, label: string, limit: number) {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text || text.length > limit || text.includes("\0")) {
    throw invalidInput(`${label} must be 1–${limit} characters long.`);
  }
  return text;
}

export function moneyInMinorUnits(value: unknown, label: string) {
  if (typeof value !== "number" && typeof value !== "string") throw invalidInput(`${label} must be a price.`);
  const decimal = String(value);
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(decimal) || Number(decimal) > 10_000_000) {
    throw invalidInput(`${label} must be 0–10,000,000 with up to two decimal places.`);
  }
  return Math.round(Number(decimal) * 100);
}

export function isoDate(value: unknown, label: string, dateOnly = false) {
  const format = dateOnly
    ? /^\d{4}-\d{2}-\d{2}$/
    : /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;
  const message = dateOnly ? `${label} must be a valid date.` : `${label} must be a valid date and time with a timezone.`;
  if (typeof value !== "string" || !format.test(value)) throw invalidInput(message);
  const day = new Date(value.slice(0, 10) + "T00:00:00Z");
  const date = new Date(value);
  if (!Number.isFinite(+date) || !Number.isFinite(+day) || day.toISOString().slice(0, 10) !== value.slice(0, 10)) {
    throw invalidInput(message);
  }
  return date;
}
