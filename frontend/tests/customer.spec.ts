import { expect, test } from "./site.ts";

test("a customer can register, filter events, book two seats, and cancel", async ({ page, site }) => {
  await page.goto(site.url);
  await page.getByRole("button", { name: "Create account", exact: true }).click({ timeout: 4000 });
  const registration = page.getByRole("dialog", { name: "Create your account" });
  await registration.getByLabel("Full name").fill("Morgan");
  await registration.getByLabel("Email address").fill("morgan@example.test");
  await registration.getByLabel("Password", { exact: true }).fill("password-for-tests");
  await registration.getByRole("button", { name: "Create account", exact: true }).click();

  await expect(page.getByRole("heading", { name: "Upcoming events" })).toBeVisible();
  const soldOut = page.getByRole("article").filter({ hasText: "Sunday Theatre" });
  await expect(soldOut.getByRole("button", { name: "Sold out" })).toBeDisabled();
  await page.getByRole("button", { name: "Concerts", exact: true }).click();
  await expect(soldOut).toHaveCount(0);
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await page.getByLabel("Maximum price").fill("300");
  await page.getByRole("button", { name: "Apply filters" }).click();

  const jazz = page.getByRole("article").filter({ hasText: "River Jazz" });
  await jazz.getByRole("button", { name: "Book tickets" }).click();
  await page.getByLabel("Quantity").fill("2");
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await expect(jazz.getByText("2 left", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "My bookings" }).click();
  await expect(page.getByText("Confirmed", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Cancel booking" }).click();
  await page.getByRole("button", { name: "Confirm cancellation" }).click();
  await expect(page.getByText("Cancelled", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Discover", exact: true }).click();
  await expect(jazz.getByText("4 left", { exact: true })).toBeVisible();
});
