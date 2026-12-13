import assert from "node:assert/strict";
import { test } from "node:test";
import { signIn, signInAdmin, startTestApp } from "./database.ts";

const concert = {
  code: "SAT-LIVE", name: "Saturday Live", venue: "Rose Hall", category: "concert",
  startsAt: "2035-03-10T19:00:00Z", price: 19.95, seatsAvailable: 4,
};
type Event = typeof concert & { id: string };
type SingleEvent = { event: Event };
type EventList = { events: Event[] };

test("events require sign-in and only admins can change them", async (t) => {
  const app = await startTestApp(t);
  const { request } = app;
  const customer = await signIn(request, "customer@example.test");
  const admin = await signInAdmin(app);

  assert.equal((await request("GET", "/api/events")).status, 401);
  assert.equal((await request("GET", "/api/events/search")).status, 401);
  assert.equal((await request("POST", "/api/events", concert, customer.token)).status, 403);
  const created = await request<SingleEvent>("POST", "/api/events", concert, admin);
  assert.equal(created.status, 201);
  const { id } = created.body.event;
  assert.deepEqual(created.body.event, { ...concert, id, startsAt: "2035-03-10T19:00:00.000Z" });

  const path = `/api/events/${id}`;
  assert.equal((await request("PUT", path, { name: "New name" }, customer.token)).status, 403);
  assert.equal((await request("DELETE", path, undefined, customer.token)).status, 403);
  assert.equal((await request("POST", path + "/add-seats", { seats: 2 }, customer.token)).status, 403);
  const updated = await request<SingleEvent>("PUT", path, { name: "New name", code: concert.code }, admin);
  assert.equal(updated.body.event.name, "New name");
  await Promise.all([2, 5].map((seats) => request("POST", path + "/add-seats", { seats }, admin)));
  const list = await request<EventList>("GET", "/api/events", undefined, customer.token);
  assert.equal(list.body.events[0].seatsAvailable, 11);

  assert.equal((await request("DELETE", path, undefined, admin)).status, 204);
  assert.equal((await request("DELETE", path, undefined, admin)).status, 404);
  assert.deepEqual((await request<EventList>("GET", "/api/events", undefined, customer.token)).body.events, []);
});

test("event codes are unique on creation and update, including simultaneous requests", async (t) => {
  const app = await startTestApp(t);
  const admin = await signInAdmin(app);
  const { request } = app;
  const duplicate = await Promise.all(["sat-live", " SAT-LIVE "].map((code) =>
    request("POST", "/api/events", { ...concert, code }, admin)));
  assert.deepEqual(duplicate.map(({ status }) => status).sort(), [201, 409]);
  const next = await request<SingleEvent>("POST", "/api/events", { ...concert, code: "NEXT-LIVE" }, admin);
  assert.equal(next.status, 201);
  const collision = await request("PUT", `/api/events/${next.body.event.id}`, { code: "sat-live" }, admin);
  assert.equal(collision.status, 409);
  assert.equal(collision.body.error.code, "EVENT_CODE_TAKEN");
});

test("upcoming events can be filtered by name, venue, category, date and price together", async (t) => {
  const app = await startTestApp(t);
  const { request, setClock } = app;
  const admin = await signInAdmin(app);
  for (const event of [
    concert,
    { ...concert, code: "THEATRE", name: "Hall Theatre", category: "theatre", price: 28 },
    { ...concert, code: "EARLIER", startsAt: "2035-03-05T05:00:00Z" },
  ]) {
    assert.equal((await request("POST", "/api/events", event, admin)).status, 201);
  }
  setClock("2035-03-05T05:00:00Z");
  const list = await request<EventList>("GET", "/api/events", undefined, admin);
  assert.deepEqual(list.body.events.map(({ code }) => code), ["SAT-LIVE", "THEATRE"]);
  const filter = "/api/events/search?name=saturday&venue=rose&category=concert&dateFrom=2035-03-10&dateTo=2035-03-10&minPrice=19.95&maxPrice=20";
  const result = await request<EventList>("GET", filter, undefined, admin);
  assert.equal(result.status, 200);
  assert.deepEqual(result.body.events.map(({ code }) => code), ["SAT-LIVE"]);
  assert.equal((await request("GET", "/api/events/search?minPrice=20&maxPrice=10", undefined, admin)).status, 400);
  assert.equal((await request("GET", "/api/events/search?dateFrom=2035-02-30", undefined, admin)).status, 400);
});

test("invalid event details and seat additions leave the stored event untouched", async (t) => {
  const app = await startTestApp(t);
  const admin = await signInAdmin(app);
  const { request } = app;
  for (const fields of [{ price: 1.005 }, { seatsAvailable: -1 }, { category: "unknown" }, { startsAt: "2035-02-30T12:00:00Z" }]) {
    assert.equal((await request("POST", "/api/events", { ...concert, ...fields }, admin)).status, 400);
  }
  const { body } = await request<SingleEvent>("POST", "/api/events", concert, admin);
  const path = `/api/events/${body.event.id}`;
  for (const seats of [0, -1, 0.5, "2", null]) {
    assert.equal((await request("POST", path + "/add-seats", { seats }, admin)).status, 400);
  }
  assert.equal((await request("PUT", "/api/events/9999999999999999999", { name: "New" }, admin)).status, 400);
  assert.equal((await request<EventList>("GET", "/api/events", undefined, admin)).body.events[0].seatsAvailable, 4);
});

test("admins can manage both upcoming and past events", async (t) => {
  const app = await startTestApp(t);
  const { request, setClock } = app;
  const admin = await signInAdmin(app);
  const customer = await signIn(request, "customer@example.test");
  await request("POST", "/api/events", concert, admin);
  setClock(concert.startsAt);
  assert.equal((await request("GET", "/api/events/manage", undefined, customer.token)).status, 403);
  const list = await request<EventList>("GET", "/api/events/manage", undefined, admin);
  assert.equal(list.status, 200);
  assert.deepEqual(list.body.events.map(({ code }) => code), [concert.code]);
  assert.deepEqual((await request<EventList>("GET", "/api/events", undefined, admin)).body.events, []);
});

test("admins can add a comedy event and customers can filter for it", async (t) => {
  const app = await startTestApp(t);
  const admin = await signInAdmin(app);
  const customer = await signIn(app.request, "customer@example.test");
  const comedy = { ...concert, code: "COMEDY", name: "Late Show Comedy", category: "comedy" };
  assert.equal((await app.request("POST", "/api/events", concert, admin)).status, 201);
  assert.equal((await app.request("POST", "/api/events", comedy, admin)).status, 201);

  const result = await app.request<EventList>("GET", "/api/events/search?category=comedy", undefined, customer.token);
  assert.equal(result.status, 200);
  assert.deepEqual(result.body.events.map(({ name }) => name), ["Late Show Comedy"]);
});
