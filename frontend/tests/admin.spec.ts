import { expect, test } from "./site.ts";

test("an admin can create and edit an event, add seats, and delete it", async ({ page, site }) => {
  await page.goto(site.url);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  const login = page.getByRole("dialog", { name: "Sign in" });
  await login.getByLabel("Email address").fill(site.adminEmail);
  await login.getByLabel("Password").fill(site.password);
  await login.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("link", { name: "Manage events", exact: true }).click({ timeout: 4000 });
  await page.getByRole("button", { name: "Add event" }).click();

  await page.getByLabel("Event code", { exact: true }).fill("OPEN-DAY");
  await page.getByLabel("Event name", { exact: true }).fill("Open Day");
  await page.getByLabel("Venue", { exact: true }).fill("West Hall");
  await page.getByRole("combobox", { name: "Category", exact: true }).selectOption("comedy");
  const startsAt = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 16);
  await page.getByLabel("Start date and time").fill(startsAt);
  await page.getByLabel("Ticket price").fill("100");
  await page.getByLabel("Seats available").fill("12");
  await page.getByRole("button", { name: "Save event" }).click();

  const event = page.getByRole("article").filter({ hasText: "OPEN-DAY" });
  await expect(event.getByRole("heading")).toHaveText("Open Day");
  await event.getByRole("button", { name: "Edit event" }).click();
  await page.getByLabel("Event name", { exact: true }).fill("Updated Open Day");
  await page.getByRole("button", { name: "Save event" }).click();
  await expect(event.getByRole("heading")).toHaveText("Updated Open Day");

  await event.getByRole("button", { name: "Add seats" }).click();
  await page.getByLabel("Seats to add").fill("7");
  await page.getByRole("button", { name: "Confirm seats" }).click();
  await expect(event.getByText("19 seats left")).toBeVisible();

  await event.getByRole("button", { name: "Delete event" }).click();
  await page.getByRole("button", { name: "Confirm deletion" }).click();
  await expect(event).toHaveCount(0);
});
