import express from "express";
import type { Pool } from "pg";
import { authRoutes } from "./auth-routes.ts";
import { sendApiError } from "./errors.ts";

export function createApp(database?: Pool, secret = "") {
  const app = express();

  app.get("/health", (_request, response) => {
    response.json({ status: "ok" });
  });

  app.use("/api", express.json({ limit: "16kb" }));
  if (database && secret) app.use("/api/auth", authRoutes(database, secret));

  app.use("/api", (_request, response) => {
    response.status(404).json({
      error: { code: "NOT_FOUND", message: "API endpoint not found." },
    });
  });

  app.use(sendApiError);
  return app;
}
