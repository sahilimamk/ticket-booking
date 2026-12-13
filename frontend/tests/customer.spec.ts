import { expect, test } from "./site.ts";

test("a customer can register, filter events, book two seats, and cancel", async ({ page, site }) => {
  await page.goto(site.url);
  await page.getByRole("button", { name: "Create account", exact: true }).click({ timeout: 4000 });
  await page.getByLabel("Name", { exact: true }).fill("Morgan");
  await page.getByLabel("Email").fill("morgan@example.test");
  await page.getByLabel("Password", { exact: true }).fill("password-for-tests");
  await page.getByRole("button", { name: "Create account", exact: true }).click();

  await expect(page.getByRole("heading", { name: "Upcoming events" })).toBeVisible();
  const soldOut = page.getByRole("article").filter({ hasText: "Sunday Theatre" });
  await expect(soldOut.getByRole("button", { name: "Sold out" })).toBeDisabled();
  await page.getByLabel("Category").selectOption("concert");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(soldOut).toHaveCount(0);

  const jazz = page.getByRole("article").filter({ hasText: "River Jazz" });
  await jazz.getByRole("button", { name: "Book" }).click();
  await page.getByLabel("Tickets").fill("2");
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await expect(jazz.getByText("2 seats left")).toBeVisible();
  await page.getByRole("button", { name: "My bookings" }).click();
  await expect(page.getByText("Confirmed", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Cancel booking" }).click();
  await page.getByRole("button", { name: "Confirm cancellation" }).click();
  await expect(page.getByText("Cancelled", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Events", exact: true }).click();
  await expect(jazz.getByText("4 seats left")).toBeVisible();
});
