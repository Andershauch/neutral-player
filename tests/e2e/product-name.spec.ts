import { randomUUID } from "crypto";
import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";

/// White-label: the product name is hidden by default and only appears on the
/// public pages when an admin turns it on. Skips when the setting is already
/// saved, so it never changes a real installation's choice.

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL);
const prisma = hasDatabaseUrl ? new PrismaClient() : null;
const TEST_PASSWORD = "Password123!";
const SETTING_KEY = "branding.showProductName";
const POWERED_BY = "Drevet af Neutralplayer";

test("the product name stays hidden until an admin turns it on", async ({ page, browser }) => {
  test.skip(!prisma, "Kræver DATABASE_URL.");
  test.setTimeout(90_000);
  const db = prisma!;
  test.skip((await db.appSetting.count({ where: { key: SETTING_KEY } })) > 0, "Valget er allerede gemt.");

  const suffix = randomUUID().slice(0, 8);
  const user = await db.user.create({
    data: { email: `e2e-brand-${suffix}@example.com`, password: await hash(TEST_PASSWORD, 12), role: "admin" },
    select: { id: true, email: true },
  });
  const organization = await db.organization.create({
    data: { name: `E2E Brand ${suffix}`, users: { create: { userId: user.id, role: "owner" } } },
    select: { id: true },
  });

  try {
    const visitor = await browser.newPage();
    await visitor.goto("/login");
    await expect(visitor.getByText(POWERED_BY)).toHaveCount(0);

    await page.goto("/login");
    await page.locator('input[type="email"]').fill(user.email);
    await page.locator('input[type="password"]').fill(TEST_PASSWORD);
    await page.getByRole("button", { name: /Log ind/i }).click();
    await page.waitForURL(/\/admin\/dashboard/, { timeout: 20_000 });

    await page.goto("/admin/settings");
    const toggle = page.getByLabel(/Drevet af Neutralplayer/);
    await expect(toggle).not.toBeChecked();
    await toggle.check();
    await expect.poll(async () => (await db.appSetting.findUnique({ where: { key: SETTING_KEY } }))?.value).toBe("true");

    await visitor.reload();
    await expect(visitor.getByText(POWERED_BY)).toBeVisible();

    await toggle.uncheck();
    await expect.poll(async () => db.appSetting.count({ where: { key: SETTING_KEY } })).toBe(0);
    await visitor.reload();
    await expect(visitor.getByText(POWERED_BY)).toHaveCount(0);
    await visitor.close();
  } finally {
    await db.appSetting.deleteMany({ where: { key: SETTING_KEY } });
    await db.auditLog.deleteMany({ where: { organizationId: organization.id } });
    await db.organization.delete({ where: { id: organization.id } });
    await db.user.delete({ where: { id: user.id } });
  }
});
