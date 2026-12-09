import { randomUUID } from "crypto";
import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";

/// Saves Mux credentials on the settings page and checks they are stored
/// encrypted. Skips when the database already holds saved video settings, so it
/// never overwrites a real configuration.

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL);
const prisma = hasDatabaseUrl ? new PrismaClient() : null;
const TEST_PASSWORD = "Password123!";

test("admin saves Mux credentials encrypted on the settings page", async ({ page }) => {
  test.skip(!prisma, "Kræver DATABASE_URL.");
  const db = prisma!;
  const existing = await db.appSetting.count({ where: { key: { startsWith: "video." } } });
  test.skip(existing > 0, "Databasen har allerede gemte videoindstillinger.");

  const suffix = randomUUID().slice(0, 8);
  const user = await db.user.create({
    data: { email: `e2e-settings-${suffix}@example.com`, password: await hash(TEST_PASSWORD, 12), role: "admin" },
    select: { id: true, email: true },
  });
  const organization = await db.organization.create({
    data: { name: `E2E Settings ${suffix}`, users: { create: { userId: user.id, role: "owner" } } },
    select: { id: true },
  });

  try {
    await page.goto("/login");
    await page.locator('input[type="email"]').fill(user.email);
    await page.locator('input[type="password"]').fill(TEST_PASSWORD);
    await page.getByRole("button", { name: /Log ind/i }).click();
    await page.waitForURL(/\/admin\/dashboard/, { timeout: 20_000 });

    await page.goto("/admin/settings");
    await expect(page.getByRole("heading", { name: /Videoudbyder: Mux/i })).toBeVisible();

    await page.getByLabel("Mux token ID").fill(`e2e-token-${suffix}`);
    await page.getByLabel("Mux token secret").fill(`e2e-secret-${suffix}`);
    await page.getByRole("button", { name: "Gem", exact: true }).click();
    await expect(page.getByText("Indstillingerne er gemt.")).toBeVisible();
    await expect(page.getByText("Gemt her i appen").first()).toBeVisible();

    const secretRow = await db.appSetting.findUnique({ where: { key: "video.mux.tokenSecret" } });
    expect(secretRow?.encrypted).toBe(true);
    expect(secretRow?.value).not.toContain(`e2e-secret-${suffix}`);

    await page.getByRole("button", { name: "Fjern gemte nøgler" }).click();
    await expect(page.getByText("De gemte nøgler er fjernet.")).toBeVisible();
    expect(await db.appSetting.count({ where: { key: { startsWith: "video." } } })).toBe(0);
  } finally {
    await db.appSetting.deleteMany({ where: { key: { startsWith: "video." } } });
    await db.organization.delete({ where: { id: organization.id } });
    await db.user.delete({ where: { id: user.id } });
  }
});
