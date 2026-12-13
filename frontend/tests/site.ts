import { expect, test as base } from "@playwright/test";
import { once } from "node:events";
import { createApp } from "../../backend/src/app.ts";
import { testDatabase, testSecret } from "../../backend/tests/database.ts";

type Site = { url: string; adminEmail: string; password: string };

export const test = base.extend<{ site: Site }>({
  site: async ({}, use) => {
    const { database, close } = await testDatabase();
    const server = createApp(database, testSecret).listen(0, "127.0.0.1");
    try {
      await once(server, "listening");
      const address = server.address();
      if (!address || typeof address === "string") throw new Error("Test server did not start");
      const url = `http://127.0.0.1:${address.port}`;
      const adminEmail = "admin@example.test";
      const password = "password-for-tests";
      async function post(path: string, body: object, token?: string) {
        return fetch(url + path, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
          body: JSON.stringify(body),
        });
      }

      const account = { name: "Admin", email: adminEmail, password };
      expect((await post("/api/auth/register", account)).status).toBe(201);
      await database.query('UPDATE "user" SET role = $1 WHERE email = $2', ["admin", adminEmail]);
      const login = await post("/api/auth/login", account);
      expect(login.status).toBe(200);
      const { token } = await login.json();
      const startsAt = new Date(Date.now() + 7 * 86_400_000).toISOString();
      for (const event of [
        { code: "RIVER-JAZZ", name: "River Jazz", category: "concert", price: 250, seatsAvailable: 4 },
        { code: "THEATRE", name: "Sunday Theatre", category: "theatre", price: 850, seatsAvailable: 0 },
      ]) {
        const result = await post("/api/events", { ...event, startsAt, venue: "River Hall" }, token);
        expect(result.status).toBe(201);
      }
      await use({ url, adminEmail, password });
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await close();
    }
  },
});

export { expect };
