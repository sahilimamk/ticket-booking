import { createApp } from "./app.ts";
import { migrate, openDatabase } from "./database.ts";

const port = Number(process.env.PORT ?? 3000);
const connectionString = process.env.DATABASE_URL;
const database = connectionString ? openDatabase(connectionString) : undefined;
if (database) await migrate(database);

const server = createApp(database).listen(port);
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => server.close(() => { void database?.end(); }));
}

server.once("listening", () => {
  const address = server.address();
  if (address && typeof address === "object") {
    console.log(`Backend listening on port ${address.port}`);
  }
});
