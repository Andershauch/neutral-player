import { expect, test } from "@playwright/test";

test("login page shows oauth and credentials options", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("link", { name: /Neutral/i })).toBeVisible();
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
