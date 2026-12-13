import { Router } from "express";
import type { Pool } from "pg";
import { requireAdmin, requireUser } from "./auth.ts";
import { bookTickets } from "./bookings.ts";
import { addSeats, createEvent, deleteEvent, findUpcomingEvents, listManagedEvents, updateEvent } from "./events.ts";
import { readId } from "./validation.ts";

export function eventRoutes(database: Pool, secret: string, clock: () => Date) {
  const routes = Router();
  routes.use(requireUser(database, secret));

  routes.get("/", async (_request, response) => {
    response.json({ events: await findUpcomingEvents(database, clock()) });
  });
  routes.get("/search", async (request, response) => {
    response.json({ events: await findUpcomingEvents(database, clock(), request.query) });
  });
  routes.get("/manage", requireAdmin, async (_request, response) => {
    response.json({ events: await listManagedEvents(database) });
  });
  routes.post("/", requireAdmin, async (request, response) => {
    response.status(201).json({ event: await createEvent(database, request.body) });
  });
  routes.put("/:id", requireAdmin, async (request, response) => {
    const event = await updateEvent(database, readId(request.params.id), request.body, clock);
    response.json({ event });
  });
  routes.delete("/:id", requireAdmin, async (request, response) => {
    await deleteEvent(database, readId(request.params.id), clock());
    response.sendStatus(204);
  });
  routes.post("/:id/add-seats", requireAdmin, async (request, response) => {
    response.json({ event: await addSeats(database, readId(request.params.id), request.body) });
  });
  routes.post("/:id/book", async (request, response) => {
    const booking = await bookTickets(database, response.locals.user.id, readId(request.params.id), request.body, clock);
    response.status(201).json({ booking });
  });
  return routes;
}
