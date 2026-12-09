import { expect, test } from "@playwright/test";

test("login page shows oauth and credentials options", async ({ page }) => {
  await page.goto("/login");
  // White-label: the header shows the organisation's name, never the product name.
  const brandLink = page.getByRole("banner").getByRole("link").first();
  await expect(brandLink).toBeVisible();
  await expect(brandLink).not.toHaveText(/neutral/i);
  await expect(page).not.toHaveTitle(/neutral/i);
  await expect(page.getByRole("button", { name: "Google" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Log ind/i })).toBeVisible();
});

test("login page offers no open signup", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByText(/Bed en administrator om en invitation/i)).toBeVisible();
  await expect(page.locator('a[href^="/register"]')).toHaveCount(0);
  await expect(page.locator('a[href^="/pricing"]')).toHaveCount(0);
});

test("SaaS-only pages are gone", async ({ page }) => {
  for (const path of ["/register", "/pricing", "/faq", "/contact", "/internal"]) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(404);
  }
});

test("health check answers without revealing anything", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ status: "ok" });
});
