import type { Page } from "@playwright/test";
import { expect, test } from "./site.ts";

async function register(page: Page, url: string, name: string, email: string) {
  await page.goto(url);
  await page.getByRole("button", { name: "Create account", exact: true }).click({ timeout: 4000 });
  const registration = page.getByRole("dialog", { name: "Create your account" });
  await registration.getByLabel("Full name").fill(name);
  await registration.getByLabel("Email address").fill(email);
  await registration.getByLabel("Password", { exact: true }).fill("password-for-tests");
  await registration.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
}

test("a customer can register, filter events, book two seats, and cancel", async ({ page, site }) => {
  await register(page, site.url, "Morgan", "morgan@example.test");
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

test("one-click customers see shared seat counts without sharing their bookings", async ({ page, site }) => {
  await page.goto(site.url);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("button", { name: "Sample Customer 1", exact: true }).click();
  await expect(page.getByText("Sample Customer 1", { exact: true })).toBeVisible();
  const viewer = await page.context().newPage();
  await viewer.clock.install();
  await viewer.goto(site.url);
  await viewer.getByRole("button", { name: "Sign in", exact: true }).click();
  await viewer.getByRole("button", { name: "Sample Customer 2", exact: true }).click();
  await expect(viewer.getByText("Sample Customer 2", { exact: true })).toBeVisible();
  const viewerEvent = viewer.getByRole("article", { name: "River Jazz" });
  await expect(viewerEvent.getByText("4 left", { exact: true })).toBeVisible();
  await viewerEvent.getByRole("button", { name: "Book tickets" }).click();
  const viewerDialog = viewer.getByRole("dialog", { name: "Book tickets" });
  await expect(viewerDialog.getByText("4 available", { exact: true })).toBeVisible();

  const buyerEvent = page.getByRole("article", { name: "River Jazz" });
  await buyerEvent.getByRole("button", { name: "Book tickets" }).click();
  await page.getByLabel("Quantity").fill("2");
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await expect(buyerEvent.getByText("2 left", { exact: true })).toBeVisible();
  await viewer.clock.fastForward(5000);
  await expect(viewerEvent.getByText("2 left", { exact: true })).toBeVisible();
  await expect(viewerDialog.getByText("2 available", { exact: true })).toBeVisible();
  await viewer.keyboard.press("Escape");

  await viewer.getByRole("link", { name: "My bookings" }).click();
  await expect(viewer.getByText("You have no bookings yet")).toBeVisible();
  await viewer.getByRole("link", { name: "Discover", exact: true }).click();
  await expect(viewerEvent.getByText("2 left", { exact: true })).toBeVisible();

  await page.getByRole("link", { name: "My bookings" }).click();
  await page.getByRole("button", { name: "Cancel booking" }).click();
  await page.getByRole("button", { name: "Confirm cancellation" }).click();
  await expect(page.getByText("Cancelled", { exact: true })).toBeVisible();
  await viewer.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(viewerEvent.getByText("4 left", { exact: true })).toBeVisible();
});
