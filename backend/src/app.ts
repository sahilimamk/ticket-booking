import express from "express";
import type { Pool } from "pg";
import { HttpError, sendApiError } from "./errors.ts";
import { logIn, requireUser } from "./auth.ts";
import { registerCustomer } from "./users.ts";

export function createApp(database?: Pool, secret = "") {
  const app = express();

  app.get("/health", (_request, response) => {
    response.json({ status: "ok" });
  });

  app.use("/api", express.json({ limit: "16kb" }));
  app.post("/api/auth/register", async (request, response) => {
    if (!database) throw new HttpError(503, "DATABASE_UNAVAILABLE", "The database is unavailable.");
    const user = await registerCustomer(database, request.body);
    response.status(201).json({ user });
  });

  if (database && secret) {
    app.post("/api/auth/login", async (request, response) => {
      response.json(await logIn(database, secret, request.body));
    });
    app.get("/api/auth/me", requireUser(database, secret), (_request, response) => {
      response.json({ user: response.locals.user });
    });
  }

  app.use("/api", (_request, response) => {
    response.status(404).json({
      error: { code: "NOT_FOUND", message: "API endpoint not found." },
    });
  });

  app.use(sendApiError);
  return app;
}
