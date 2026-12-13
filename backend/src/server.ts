import { createApp } from "./app.ts";
import { migrate, openDatabase } from "./database.ts";

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? "127.0.0.1";
const connectionString = process.env.DATABASE_URL;
const secret = process.env.JWT_SECRET ?? "";
if (connectionString && secret.length < 32) throw new Error("Set JWT_SECRET to at least 32 characters.");
const database = connectionString ? openDatabase(connectionString) : undefined;
if (database) await migrate(database);

const server = createApp(database, secret).listen(port, host);
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => server.close(() => { void database?.end(); }));
}

server.once("listening", () => {
  const address = server.address();
  if (address && typeof address === "object") {
    console.log(`Backend listening on ${host}:${address.port}`);
  }
});
