import { Router } from "express";
import type { Pool } from "pg";
import { requireUser } from "./auth.ts";
import { cancelBooking, listBookings } from "./bookings.ts";
import { readId } from "./validation.ts";

export function bookingRoutes(database: Pool, secret: string, clock: () => Date) {
  const routes = Router();
  routes.use(requireUser(database, secret));

  routes.get("/me", async (_request, response) => {
    response.json({ bookings: await listBookings(database, response.locals.user.id, clock()) });
  });
  routes.post("/:id/cancel", async (request, response) => {
    const booking = await cancelBooking(database, response.locals.user.id, readId(request.params.id), clock);
    response.json({ booking });
  });
  return routes;
}
