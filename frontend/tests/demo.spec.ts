import { expect, test } from "./site.ts";

test("demo guests can book and cancel without writing to the live API", async ({ page, site }) => {
  const liveRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/")) liveRequests.push(request.url());
  });
  await page.goto(site.url);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("button", { name: "Demo guest" }).click({ timeout: 4000 });
  await expect(page.getByText("Demo mode", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Manage events" })).toHaveCount(0);

  const liveShow = page.getByRole("article", { name: "After Dark Live" });
  await liveShow.getByRole("button", { name: "Book tickets" }).click();
  await page.getByLabel("Quantity").fill("2");
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await expect(liveShow.getByText("86 left")).toBeVisible();
  await page.getByRole("link", { name: "My bookings" }).click();
  await expect(page.getByText("Confirmed", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Confirmed", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Cancel booking" }).click();
  await page.getByRole("button", { name: "Confirm cancellation" }).click();
  await expect(page.getByText("Cancelled", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Discover" }).click();
  await expect(liveShow.getByText("88 left")).toBeVisible();
  expect(liveRequests).toEqual([]);
});

test("demo organizers can manage events and another browser context starts with fresh listings", async ({ page, site, browser }) => {
  const liveRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/")) liveRequests.push(request.url());
  });
  await page.goto(site.url);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("button", { name: "Demo organizer" }).click({ timeout: 4000 });
  await page.getByRole("link", { name: "Manage events" }).click();
  await page.getByRole("button", { name: "Add event", exact: true }).click();
  await page.getByLabel("Event name").fill("Demo Night");
  await page.getByLabel("Event code").fill("DEMO-NIGHT");
  await page.getByLabel("Venue").fill("Demo Hall");
  const nextWeek = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 16);
  await page.getByLabel("Start date and time").fill(nextWeek);
  await page.getByLabel("Ticket price").fill("50");
  await page.getByLabel("Seats available").fill("10");
  await page.getByRole("button", { name: "Save event" }).click();
  await expect(page.getByRole("article", { name: "Demo Night" })).toBeVisible();

  const event = page.getByRole("article", { name: "After Dark Live" });
  await event.getByRole("button", { name: "Edit event" }).click();
  await page.getByLabel("Event name").fill("Renamed Show");
  await page.getByRole("button", { name: "Save event" }).click();
  const renamed = page.getByRole("article", { name: "Renamed Show" });
  await renamed.getByRole("button", { name: "Add seats" }).click();
  await page.getByLabel("Seats to add").fill("5");
  await page.getByRole("button", { name: "Confirm seats" }).click();
  await expect(renamed.getByText("93 seats left")).toBeVisible();
  await renamed.getByRole("button", { name: "Delete event" }).click();
  await page.getByRole("button", { name: "Confirm deletion" }).click();
  await expect(renamed).toHaveCount(0);

  const fresh = await browser.newContext();
  try {
    const other = await fresh.newPage();
    await other.goto(site.url);
    await other.getByRole("button", { name: "Sign in", exact: true }).click();
    await other.getByRole("button", { name: "Demo organizer" }).click();
    await other.getByRole("link", { name: "Manage events" }).click();
    await expect(other.getByRole("article", { name: "After Dark Live" }).getByText("88 seats left")).toBeVisible();
    await expect(other.getByRole("article", { name: "Demo Night" })).toHaveCount(0);
  } finally {
    await fresh.close();
  }
  expect(liveRequests).toEqual([]);
});
