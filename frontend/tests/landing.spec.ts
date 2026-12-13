import { expect, test } from "./site.ts";

test("the Showline landing page lets guests explore sample events on mobile", async ({ page, site }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(site.url);
  await expect(page.getByRole("heading", { name: "Good nights start here." })).toBeVisible({ timeout: 4000 });
  await expect(page.getByRole("link", { name: "Find an event" })).toHaveAttribute("href", "#events");
  await expect(page.getByText("Sample listings. Sign in to see live availability.")).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(6);
  await expect(page.getByRole("heading", { name: "After Dark Live" })).toBeVisible();

  await page.getByRole("button", { name: "Comedy", exact: true }).click();
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Sold out" })).toBeDisabled();
  await page.getByRole("button", { name: "All events", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search events or venues" }).fill("The Assembly");
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.getByRole("button", { name: "Book tickets" }).click();
  await expect(page.getByRole("dialog", { name: "Sign in" })).toBeVisible();

  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
