import express from "express";
import type { Pool } from "pg";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { authRoutes } from "./auth-routes.ts";
import { bookingRoutes } from "./booking-routes.ts";
import { sendApiError } from "./errors.ts";
import { eventRoutes } from "./event-routes.ts";

export function createApp(database?: Pool, secret = "", clock = () => new Date()) {
  const app = express();

  app.get("/health", (_request, response) => {
    response.json({ status: "ok" });
  });

  app.use("/api", express.json({ limit: "16kb" }));
  if (database && secret) {
    app.use("/api/auth", authRoutes(database, secret));
    app.use("/api/events", eventRoutes(database, secret, clock));
    app.use("/api/bookings", bookingRoutes(database, secret, clock));
  }

  app.use("/api", (_request, response) => {
    response.status(404).json({
      error: { code: "NOT_FOUND", message: "API endpoint not found." },
    });
  });

  const frontend = fileURLToPath(new URL("../../frontend/dist/", import.meta.url));
  if (existsSync(frontend + "index.html")) {
    app.use(express.static(frontend));
    app.get("/{*path}", (_request, response) => response.sendFile("index.html", { root: frontend }));
  }

  app.use(sendApiError);
  return app;
}
