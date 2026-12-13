import type { Pool, PoolClient } from "pg";
import { transaction } from "./database.ts";
import { HttpError } from "./errors.ts";
import { wholeNumber } from "./validation.ts";

type EventForBooking = {
  starts_at: Date;
  seats_available: number;
  price_minor: number;
  deleted_at: Date | null;
};

type BookingRow = {
  id: string;
  event_id: string;
  user_id: string;
  ticket_count: number;
  unit_price_minor: number | null;
  total_minor: string | null;
  booked_at: Date;
  cancelled_at: Date | null;
  status: "confirmed" | "cancelled";
  code: string;
  title: string;
  venue: string;
  category: string;
  starts_at: Date;
  deleted_at: Date | null;
};

const bookingDetails = `
  SELECT b.id, b.event_id, b.user_id, b.ticket_count, b.unit_price_minor,
    b.total_minor, b.booked_at, b.cancelled_at, b.status, e.code, e.title,
    e.venue, e.category, e.starts_at, e.deleted_at
  FROM bookings b JOIN event e ON e.id = b.event_id
`;

function totalPrice(total: string | null) {
  if (total === null) return null;
  const cents = total.padStart(3, "0");
  return cents.slice(0, -2) + "." + cents.slice(-2);
}

function displayBooking(row: BookingRow, now: Date) {
  return {
    id: row.id,
    eventId: row.event_id,
    userId: row.user_id,
    tickets: row.ticket_count,
    unitPrice: row.unit_price_minor === null ? null : row.unit_price_minor / 100,
    totalPrice: totalPrice(row.total_minor),
    bookedAt: row.booked_at.toISOString(),
    cancelledAt: row.cancelled_at?.toISOString() ?? null,
    status: row.status,
    canCancel: row.status === "confirmed" && row.starts_at > now,
    event: {
      id: row.event_id,
      code: row.code,
      name: row.title,
      venue: row.venue,
      category: row.category,
      startsAt: row.starts_at.toISOString(),
      deleted: row.deleted_at !== null,
    },
  };
}

async function getBooking(connection: PoolClient, id: string, now: Date) {
  const { rows } = await connection.query<BookingRow>(bookingDetails + " WHERE b.id = $1", [id]);
  return displayBooking(rows[0], now);
}

export async function bookTickets(database: Pool, userId: string, eventId: string, body: unknown, clock: () => Date) {
  const tickets = wholeNumber((body as { tickets?: unknown })?.tickets, "Tickets", 1);
  return transaction(database, async (connection) => {
    const { rows } = await connection.query<EventForBooking>(
      "SELECT starts_at, seats_available, price_minor, deleted_at FROM event WHERE id = $1 FOR UPDATE",
      [eventId],
    );
    const event = rows[0];
    if (!event || event.deleted_at) throw new HttpError(404, "EVENT_NOT_FOUND", "Event not found.");
    const now = clock();
    if (event.starts_at <= now) throw new HttpError(409, "EVENT_STARTED", "This event has already started.");
    if (tickets > event.seats_available) {
      throw new HttpError(409, "INSUFFICIENT_SEATS", "There are not enough seats left for this booking.");
    }

    await connection.query("UPDATE event SET seats_available = seats_available - $2 WHERE id = $1", [eventId, tickets]);
    const total = (BigInt(event.price_minor) * BigInt(tickets)).toString();
    const inserted = await connection.query<{ id: string }>(
      `INSERT INTO bookings (user_id, event_id, ticket_count, unit_price_minor, total_minor, booked_at)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [userId, eventId, tickets, event.price_minor, total, now],
    );
    return getBooking(connection, inserted.rows[0].id, now);
  });
}

export async function listBookings(database: Pool, userId: string, now: Date) {
  const { rows } = await database.query<BookingRow>(
    bookingDetails + " WHERE b.user_id = $1 ORDER BY b.booked_at DESC, b.id DESC",
    [userId],
  );
  return rows.map((row) => displayBooking(row, now));
}

export async function cancelBooking(database: Pool, userId: string, id: string, clock: () => Date) {
  return transaction(database, async (connection) => {
    // Lock the event first, matching the lock order used when booking tickets.
    const { rows } = await connection.query<{ event_id: string; starts_at: Date }>(
      `SELECT b.event_id, e.starts_at FROM bookings b
       JOIN event e ON e.id = b.event_id WHERE b.id = $1 AND b.user_id = $2
       FOR UPDATE OF e`, [id, userId],
    );
    const ownedBooking = rows[0];
    if (!ownedBooking) throw new HttpError(404, "BOOKING_NOT_FOUND", "Booking not found.");
    const now = clock();
    if (ownedBooking.starts_at <= now) {
      throw new HttpError(409, "EVENT_STARTED", "Bookings can only be cancelled before the event starts.");
    }
    const cancelled = await connection.query<{ ticket_count: number }>(
      `UPDATE bookings SET status = 'cancelled', cancelled_at = $3
       WHERE id = $1 AND user_id = $2 AND status = 'confirmed' RETURNING ticket_count`,
      [id, userId, now],
    );
    if (!cancelled.rows[0]) throw new HttpError(409, "ALREADY_CANCELLED", "This booking is already cancelled.");

    await connection.query("UPDATE event SET seats_available = seats_available + $2 WHERE id = $1", [
      ownedBooking.event_id, cancelled.rows[0].ticket_count,
    ]);
    return getBooking(connection, id, now);
  });
}
