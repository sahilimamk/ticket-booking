import type { Booking, EventDetails, Session, User } from "./api";
import { sampleEvents } from "./sampleEvents";

const storageKey = "showline-demo-data";
const sessions = {
  guest: {
    token: "showline-demo-guest",
    user: { id: "demo-guest", name: "Demo Guest", email: "guest@showline.test", role: "customer" },
  },
  organizer: {
    token: "showline-demo-organizer",
    user: { id: "demo-organizer", name: "Demo Organizer", email: "organizer@showline.test", role: "admin" },
  },
} satisfies Record<string, Session>;

type DemoEvent = EventDetails & { deleted: boolean };
type DemoBooking = Booking & { userId: string };
type DemoData = { events: DemoEvent[]; bookings: DemoBooking[] };

export function demoSession(token?: string) {
  return Object.values(sessions).find((session) => session.token === token);
}

export function startDemo(role: keyof typeof sessions) {
  saveDemo(readDemo());
  return sessions[role];
}

function readDemo(): DemoData {
  const raw = sessionStorage.getItem(storageKey);
  if (raw) {
    try {
      const saved: DemoData = JSON.parse(raw);
      if (saved?.events && saved?.bookings) return saved;
    } catch {
      sessionStorage.removeItem(storageKey);
    }
  }
  return { events: sampleEvents(new Date()).map((event) => ({ ...event, deleted: false })), bookings: [] };
}

function saveDemo(data: DemoData) {
  sessionStorage.setItem(storageKey, JSON.stringify(data));
}

function seats(value: unknown, minimum: number) {
  if (typeof value !== "number" || !Number.isInteger(value) || value < minimum || value > 1_000_000_000) {
    throw new Error("Enter a valid whole number of seats.");
  }
  return value;
}

function checkOrganizer(user: User) {
  if (user.role !== "admin") throw new Error("Organizer access is required.");
}

function listEvents(events: DemoEvent[], filters: URLSearchParams, now: number, all = false) {
  const search = (filters.get("q") ?? "").toLowerCase();
  const category = filters.get("category");
  const from = filters.get("dateFrom");
  const to = filters.get("dateTo");
  const min = filters.get("minPrice");
  const max = filters.get("maxPrice");
  return events.filter((event) => !event.deleted
    && (all || Date.parse(event.startsAt) > now)
    && `${event.name} ${event.venue}`.toLowerCase().includes(search)
    && (!category || event.category === category)
    && (!from || event.startsAt >= from)
    && (!to || event.startsAt <= to)
    && (min === null || event.price >= Number(min))
    && (max === null || event.price <= Number(max)))
    .sort((first, second) => first.startsAt.localeCompare(second.startsAt));
}

function saveEvent(data: DemoData, input: Partial<EventDetails>, current?: DemoEvent) {
  const event = {
    ...current, ...input, id: current?.id ?? crypto.randomUUID(), deleted: false,
  } as DemoEvent;
  event.code = (event.code ?? "").trim().toUpperCase();
  event.name = (event.name ?? "").trim();
  event.venue = (event.venue ?? "").trim();
  if (!event.code || !event.name || !event.venue || !Number.isFinite(Date.parse(event.startsAt))) {
    throw new Error("Enter the event code, name, venue, and start time.");
  }
  if (!Number.isFinite(event.price) || event.price < 0) throw new Error("Enter a valid ticket price.");
  seats(event.seatsAvailable, 0);
  if (data.events.some((item) => item.code === event.code && item.id !== event.id)) {
    throw new Error("That event code is already in use.");
  }

  data.events = data.events.filter((item) => item.id !== event.id).concat(event);
  saveDemo(data);
  return { event };
}

function bookingView(booking: DemoBooking, event: Booking["event"], now: number): DemoBooking {
  const { id, code, name, venue, category, startsAt, deleted } = event;
  return {
    ...booking,
    event: { id, code, name, venue, category, startsAt, deleted },
    canCancel: booking.status === "confirmed" && Date.parse(startsAt) > now,
  };
}

function reserve(data: DemoData, event: DemoEvent, user: User, tickets: number, now: number) {
  if (Date.parse(event.startsAt) <= now) throw new Error("This event has already started.");
  if (tickets > event.seatsAvailable) throw new Error("There are not enough seats left.");
  const total = BigInt(Math.round(event.price * 100)) * BigInt(tickets);
  const cents = (total % 100n).toString().padStart(2, "0");
  event.seatsAvailable -= tickets;
  const booking = bookingView({
    id: crypto.randomUUID().slice(0, 8),
    userId: user.id,
    tickets,
    totalPrice: `${total / 100n}.${cents}` as Booking["totalPrice"],
    bookedAt: new Date(now).toISOString(),
    status: "confirmed",
    event,
    canCancel: true,
  }, event, now);
  data.bookings.unshift(booking);
  saveDemo(data);
  return { booking };
}

export function demoRequest(path: string, method: string, body: unknown, user: User) {
  const url = new URL(path, "https://showline.test");
  const [, resource, id, action] = url.pathname.split("/");
  if (url.pathname === "/auth/me") return { user };

  const data = readDemo();
  const now = Date.now();
  const input = (body ?? {}) as Partial<EventDetails> & { tickets?: unknown; seats?: unknown };

  if (method === "GET" && resource === "events") {
    if (id === "manage") checkOrganizer(user);
    return { events: listEvents(data.events, url.searchParams, now, id === "manage") };
  }
  if (method === "POST" && resource === "events" && !id) {
    checkOrganizer(user);
    return saveEvent(data, input);
  }
  if (resource === "events" && id) {
    const event = data.events.find((item) => item.id === id && !item.deleted);
    if (!event) throw new Error("Event not found.");
    if (method === "POST" && action === "book") return reserve(data, event, user, seats(input.tickets, 1), now);

    checkOrganizer(user);
    if (method === "PUT" && !action) return saveEvent(data, input, event);
    if (method === "DELETE" && !action) {
      event.deleted = true;
      saveDemo(data);
      return;
    }
    if (method === "POST" && action === "add-seats") {
      event.seatsAvailable = seats(event.seatsAvailable + seats(input.seats, 1), 1);
      saveDemo(data);
      return { event };
    }
  }

  const owned = data.bookings.filter((booking) => booking.userId === user.id);
  if (method === "GET" && resource === "bookings" && id === "me") {
    return { bookings: owned.map((booking) => {
      const event = data.events.find((item) => item.id === booking.event.id) ?? booking.event;
      return bookingView(booking, event, now);
    }) };
  }
  if (method === "POST" && resource === "bookings" && action === "cancel") {
    const booking = owned.find((item) => item.id === id);
    if (!booking) throw new Error("Booking not found.");
    const event = data.events.find((item) => item.id === booking.event.id);
    if (!event || Date.parse(event.startsAt) <= now) throw new Error("This event has already started.");
    if (booking.status === "cancelled") throw new Error("This booking is already cancelled.");
    booking.status = "cancelled";
    event.seatsAvailable += booking.tickets;
    saveDemo(data);
    return { booking: bookingView(booking, event, now) };
  }
  throw new Error("This action is unavailable in the demo.");
}
