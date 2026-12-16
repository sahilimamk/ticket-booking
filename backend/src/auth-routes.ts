import { Router } from "express";
import type { Pool } from "pg";
import { logIn, requireUser, signInAsSampleCustomer } from "./auth.ts";
import { registerCustomer } from "./users.ts";

export function authRoutes(database: Pool, secret: string) {
  const routes = Router();
  routes.post("/register", async (request, response) => {
    const user = await registerCustomer(database, request.body);
    response.status(201).json({ user });
  });

  routes.post("/login", async (request, response) => {
    response.json(await logIn(database, secret, request.body));
  });

  routes.post("/sample", async (request, response) => {
    const session = await signInAsSampleCustomer(database, secret, request.body);
    response.set("Cache-Control", "no-store").json(session);
  });

  routes.get("/me", requireUser(database, secret), (_request, response) => {
    response.json({ user: response.locals.user });
  });
  return routes;
}
