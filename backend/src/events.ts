import type { Pool } from "pg";
import { transaction } from "./database.ts";
import { HttpError } from "./errors.ts";
import { invalidInput, isoDate, moneyInMinorUnits, requiredText, seatLimit, wholeNumber } from "./validation.ts";

const categories = ["concert", "conference", "sports", "theatre", "comedy"] as const;
type Category = typeof categories[number];

type EventRow = {
  id: string;
  code: string;
  title: string;
  venue: string;
  category: Category;
  starts_at: Date;
  price_minor: number;
  seats_available: number;
  capacity: number;
};

const eventColumns = "id, code, title, venue, category, starts_at, price_minor, seats_available, capacity";

function displayEvent(row: EventRow) {
  return {
    id: row.id, code: row.code, name: row.title, venue: row.venue, category: row.category,
    startsAt: row.starts_at.toISOString(), price: row.price_minor / 100, seatsAvailable: row.seats_available,
  };
}

function categoryOf(value: unknown) {
  if (!categories.includes(value as Category)) {
    throw invalidInput("Choose concert, conference, sports, theatre, or comedy.");
  }
  return value as Category;
}

function eventCode(value: unknown) {
  const code = requiredText(value, "Event code", 40).toUpperCase();
  if (!/^[A-Z0-9]+([_-][A-Z0-9]+)*$/.test(code) || code.length > 40) {
    throw invalidInput("Use letters, numbers, hyphens, or underscores for the event code.");
  }
  return code;
}

function priceOf(value: unknown) {
  if (typeof value !== "number") throw invalidInput("Price must be a number.");
  return moneyInMinorUnits(value, "Price");
}

function missingEvent() {
  return new HttpError(404, "EVENT_NOT_FOUND", "Event not found.");
}

function checkEventCode(error: unknown): never {
  const violation = error as { code?: string; constraint?: string };
  if (violation.code === "23505" && violation.constraint === "event_code_unique") {
    throw new HttpError(409, "EVENT_CODE_TAKEN", "That event code is already in use.");
  }
  throw error;
}

export async function createEvent(database: Pool, body: unknown) {
  const input = (body ?? {}) as Record<string, unknown>;
  const seats = wholeNumber(input.seatsAvailable, "Seats available", 0);
  try {
    const { rows } = await database.query<EventRow>(
      `INSERT INTO event (code, title, venue, category, starts_at, price_minor, seats_available, capacity)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $7) RETURNING ${eventColumns}`,
      [
        eventCode(input.code), requiredText(input.name, "Event name", 120), requiredText(input.venue, "Venue", 120),
        categoryOf(input.category), isoDate(input.startsAt, "Event start"), priceOf(input.price), seats,
      ],
    );
    return displayEvent(rows[0]);
  } catch (error) {
    checkEventCode(error);
  }
}

export async function updateEvent(database: Pool, id: string, body: unknown, clock: () => Date) {
  const input = (body ?? {}) as Record<string, unknown>;
  if (typeof body !== "object" || Array.isArray(body) || !body || !Object.keys(input).length) {
    throw invalidInput("Provide event details to update.");
  }

  try {
    return await transaction(database, async (connection) => {
      const { rows } = await connection.query<EventRow>(
        `SELECT ${eventColumns} FROM event WHERE id = $1 AND deleted_at IS NULL FOR UPDATE`, [id],
      );
      const event = rows[0];
      if (!event) throw missingEvent();
      const startsAt = input.startsAt === undefined ? event.starts_at : isoDate(input.startsAt, "Event start");
      if (+startsAt !== +event.starts_at && event.starts_at <= clock()) {
        throw new HttpError(409, "EVENT_STARTED", "The start time cannot change after the event begins.");
      }
      const available = input.seatsAvailable === undefined
        ? event.seats_available : wholeNumber(input.seatsAvailable, "Seats available", 0);
      const capacity = event.capacity - event.seats_available + available;
      if (input.seatsAvailable !== undefined && capacity > seatLimit) throw invalidInput("Event capacity is too large.");

      const updated = await connection.query<EventRow>(
        `UPDATE event SET code = $2, title = $3, venue = $4, category = $5, starts_at = $6,
          price_minor = $7, seats_available = $8, capacity = $9 WHERE id = $1 RETURNING ${eventColumns}`,
        [
          id, input.code === undefined ? event.code : eventCode(input.code),
          input.name === undefined ? event.title : requiredText(input.name, "Event name", 120),
          input.venue === undefined ? event.venue : requiredText(input.venue, "Venue", 120),
          input.category === undefined ? event.category : categoryOf(input.category), startsAt,
          input.price === undefined ? event.price_minor : priceOf(input.price), available, capacity,
        ],
      );
      return displayEvent(updated.rows[0]);
    });
  } catch (error) {
    checkEventCode(error);
  }
}

export async function addSeats(database: Pool, id: string, body: unknown) {
  const seats = wholeNumber((body as { seats?: unknown })?.seats, "Seats to add", 1);
  const { rows } = await database.query<EventRow>(
    `UPDATE event SET capacity = capacity + $2, seats_available = seats_available + $2
     WHERE id = $1 AND deleted_at IS NULL AND capacity::bigint + $2 <= $3 RETURNING ${eventColumns}`,
    [id, seats, seatLimit],
  );
  if (!rows[0]) {
    const existing = await database.query("SELECT id FROM event WHERE id = $1 AND deleted_at IS NULL", [id]);
    if (!existing.rowCount) throw missingEvent();
    throw invalidInput("Event capacity is too large.");
  }
  return displayEvent(rows[0]);
}

export async function deleteEvent(database: Pool, id: string, now: Date) {
  const { rowCount } = await database.query(
    "UPDATE event SET deleted_at = $2 WHERE id = $1 AND deleted_at IS NULL", [id, now],
  );
  if (!rowCount) throw missingEvent();
}

export async function findUpcomingEvents(database: Pool, now: Date, input: Record<string, unknown> = {}) {
  const conditions = ["deleted_at IS NULL", "starts_at > $1"];
  const values: unknown[] = [now];
  function filter(sql: string, value: unknown) {
    values.push(value);
    conditions.push(sql.replace("?", `$${values.length}`));
  }

  if (input.q !== undefined) {
    filter("strpos(lower(title || ' ' || venue), ?) > 0", requiredText(input.q, "Search", 120).toLowerCase());
  }
  if (input.name !== undefined) filter("strpos(lower(title), ?) > 0", requiredText(input.name, "Name", 120).toLowerCase());
  if (input.venue !== undefined) filter("strpos(lower(venue), ?) > 0", requiredText(input.venue, "Venue", 120).toLowerCase());
  if (input.category !== undefined) filter("category = ?", categoryOf(input.category));

  const isDateOnly = (value: unknown) => typeof value === "string" && value.length === 10;
  const from = input.dateFrom === undefined ? undefined : isoDate(input.dateFrom, "Start date", isDateOnly(input.dateFrom));
  const to = input.dateTo === undefined ? undefined : isoDate(input.dateTo, "End date", isDateOnly(input.dateTo));
  if (to && isDateOnly(input.dateTo)) {
    to.setUTCDate(to.getUTCDate() + 1);
    if (from && from >= to) throw invalidInput("Start date must be on or before end date.");
    filter("starts_at < ?", to);
  } else if (to) {
    if (from && from > to) throw invalidInput("Start date must be on or before end date.");
    filter("starts_at <= ?", to);
  }
  if (from) filter("starts_at >= ?", from);

  const min = input.minPrice === undefined ? undefined : moneyInMinorUnits(input.minPrice, "Minimum price");
  const max = input.maxPrice === undefined ? undefined : moneyInMinorUnits(input.maxPrice, "Maximum price");
  if (min !== undefined && max !== undefined && min > max) throw invalidInput("Minimum price must be at most maximum price.");
  if (min !== undefined) filter("price_minor >= ?", min);
  if (max !== undefined) filter("price_minor <= ?", max);

  const { rows } = await database.query<EventRow>(
    `SELECT ${eventColumns} FROM event WHERE ${conditions.join(" AND ")} ORDER BY starts_at, id`,
    values,
  );
  return rows.map(displayEvent);
}

export async function listManagedEvents(database: Pool) {
  const { rows } = await database.query<EventRow>(
    `SELECT ${eventColumns} FROM event WHERE deleted_at IS NULL ORDER BY starts_at, id`,
  );
  return rows.map(displayEvent);
}
