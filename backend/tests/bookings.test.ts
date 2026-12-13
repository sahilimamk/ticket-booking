import assert from "node:assert/strict";
import { test } from "node:test";
import { signIn, signInAdmin, startTestApp } from "./database.ts";

const eventDetails = {
  code: "WEEKEND", name: "Weekend Live", venue: "Rose Hall", category: "concert",
  startsAt: "2035-03-10T19:00:00Z", price: 19.95, seatsAvailable: 4,
};
type Event = { id: string; seatsAvailable: number };
type Booking = {
  id: string; userId: string; eventId: string; status: string; tickets: number;
  totalPrice: string; bookedAt: string; cancelledAt: string | null; canCancel: boolean;
  event: { id: string; name: string; deleted: boolean };
};

async function bookingSetup(t: Parameters<typeof startTestApp>[0], available = 4) {
  const app = await startTestApp(t);
  const customer = await signIn(app.request, "buyer@example.test");
  const admin = await signInAdmin(app);
  const result = await app.request<{ event: Event }>(
    "POST", "/api/events", { ...eventDetails, seatsAvailable: available }, admin,
  );
  assert.equal(result.status, 201);
  const id = result.body.event.id;
  const event = `/api/events/${id}`;
  const mine = (token = customer.token) =>
    app.request<{ bookings: Booking[] }>("GET", "/api/bookings/me", undefined, token);
  const book = (tickets: unknown, token = customer.token) =>
    app.request<{ booking: Booking }>("POST", event + "/book", { tickets }, token);
  const seats = async () => {
    const { rows } = await app.database.query<{ seats_available: number }>(
      "SELECT seats_available FROM event WHERE id = $1", [id],
    );
    return rows[0].seats_available;
  };
  return { ...app, customer, admin, id, event, book, mine, seats };
}

test("booking endpoints require sign-in and reject invalid quantities without changing inventory", async (t) => {
  const { request, event, book, mine, seats } = await bookingSetup(t);
  assert.equal((await request("POST", event + "/book", { tickets: 1 })).status, 401);
  assert.equal((await request("GET", "/api/bookings/me")).status, 401);
  assert.equal((await request("POST", "/api/bookings/1/cancel")).status, 401);
  for (const count of [undefined, null, 0, -1, 0.5, "2"]) {
    assert.equal((await book(count)).status, 400);
  }
  assert.equal((await book(5)).status, 409);
  assert.equal(await seats(), 4);
  assert.deepEqual((await mine()).body.bookings, []);
});

test("confirmed bookings preserve the price at purchase and appear only for the buyer", async (t) => {
  const app = await bookingSetup(t);
  const { request, event, customer, admin, id, book, mine, seats } = app;
  const confirmed = await book(3);
  assert.equal(confirmed.status, 201);
  assert.equal(await seats(), 1);
  const { booking } = confirmed.body;
  assert.equal(booking.userId, customer.id);
  assert.equal(booking.eventId, id);
  assert.equal(booking.tickets, 3);
  assert.equal(booking.totalPrice, "59.85");
  assert.equal(booking.bookedAt, "2035-03-04T12:00:00.000Z");
  assert.equal(booking.status, "confirmed");
  assert.equal(booking.canCancel, true);
  assert.equal(booking.event.name, eventDetails.name);

  assert.equal((await request("PUT", event, { price: 35 }, admin)).status, 200);
  assert.deepEqual((await mine()).body.bookings, [booking]);
  assert.deepEqual((await mine(admin)).body.bookings, []);
});

test("simultaneous booking requests cannot oversell the last seats", async (t) => {
  const { book, mine, seats } = await bookingSetup(t, 3);
  const requests = await Promise.all(Array.from({ length: 8 }, () => book(1)));
  assert.equal(requests.filter(({ status }) => status === 201).length, 3);
  assert.equal(requests.filter(({ status }) => status === 409).length, 5);
  assert.equal((await mine()).body.bookings.length, 3);
  assert.equal(await seats(), 0);
});

test("only the owner can cancel and even concurrent cancellations return seats once", async (t) => {
  const { request, customer, admin, book, mine, seats } = await bookingSetup(t);
  const { body: { booking } } = await book(2);
  const path = `/api/bookings/${booking.id}/cancel`;
  assert.equal((await request("POST", path, undefined, admin)).status, 404);
  assert.equal(await seats(), 2);

  const attempts = await Promise.all([1, 2].map(() =>
    request("POST", path, undefined, customer.token)));
  assert.deepEqual(attempts.map(({ status }) => status).sort(), [200, 409]);
  assert.equal(await seats(), 4);
  const cancelled = (await mine()).body.bookings[0];
  assert.equal(cancelled.status, "cancelled");
  assert.equal(cancelled.cancelledAt, "2035-03-04T12:00:00.000Z");
  assert.equal(cancelled.canCancel, false);
});

test("booking and cancellation are closed at the exact event start", async (t) => {
  const { request, setClock, customer, book, mine, seats } = await bookingSetup(t);
  const { body: { booking } } = await book(1);
  setClock(eventDetails.startsAt);
  assert.equal((await book(1)).status, 409);
  assert.equal((await request("POST", `/api/bookings/${booking.id}/cancel`, undefined, customer.token)).status, 409);
  const history = (await mine()).body.bookings;
  assert.equal(history.length, 1);
  assert.equal(history[0].status, "confirmed");
  assert.equal(history[0].canCancel, false);
  assert.equal(await seats(), 3);
});

test("deleting an event keeps history and allows the owner to cancel before the original start", async (t) => {
  const { request, event, customer, admin, book, mine, seats } = await bookingSetup(t);
  const { body: { booking } } = await book(1);
  assert.equal((await request("DELETE", event, undefined, admin)).status, 204);
  assert.equal((await book(1)).status, 404);
  assert.equal((await mine()).body.bookings[0].event.deleted, true);
  assert.equal((await request("POST", `/api/bookings/${booking.id}/cancel`, undefined, customer.token)).status, 200);
  assert.equal(await seats(), 4);
});
