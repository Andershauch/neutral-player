import { randomUUID } from "crypto";
import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";

/// Saves SMTP settings that point at a closed local port, so nothing can ever
/// be delivered: the test mail and the invitation must both fail gracefully,
/// and the invitation must still give a link to copy. Skips when the database
/// already holds saved mail settings, so it never overwrites a real setup.

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL);
const prisma = hasDatabaseUrl ? new PrismaClient() : null;
const TEST_PASSWORD = "Password123!";

test("mail settings are stored encrypted, and a failed mail falls back to a link", async ({ page }) => {
  test.skip(!prisma, "Kræver DATABASE_URL.");
  test.setTimeout(90_000);
  const db = prisma!;
  const existing = await db.appSetting.count({ where: { key: { startsWith: "mail." } } });
  test.skip(existing > 0, "Databasen har allerede gemte mailindstillinger.");

  const suffix = randomUUID().slice(0, 8);
  const inviteeEmail = `e2e-invitee-${suffix}@example.com`;
  const user = await db.user.create({
    data: { email: `e2e-mail-${suffix}@example.com`, password: await hash(TEST_PASSWORD, 12), role: "admin" },
    select: { id: true, email: true },
  });
  const organization = await db.organization.create({
    data: { name: `E2E Mail ${suffix}`, users: { create: { userId: user.id, role: "owner" } } },
    select: { id: true },
  });

  try {
    await page.goto("/login");
    await page.locator('input[type="email"]').fill(user.email);
    await page.locator('input[type="password"]').fill(TEST_PASSWORD);
    await page.getByRole("button", { name: /Log ind/i }).click();
    await page.waitForURL(/\/admin\/dashboard/, { timeout: 20_000 });

    await page.goto("/admin/settings");
    await page.getByLabel("Mailudbyder").selectOption("smtp");
    await page.getByLabel("Afsender").fill("E2E <e2e@example.com>");
    await page.getByLabel("SMTP-server").fill("127.0.0.1");
    await page.getByLabel("Port", { exact: true }).fill("1");
    await page.getByLabel("Brugernavn (valgfrit)").fill("e2e-user");
    await page.getByLabel("Adgangskode (valgfri)").fill(`e2e-pass-${suffix}`);
    await page.getByRole("button", { name: "Gem mailindstillinger" }).click();
    await expect(page.getByText("Mailindstillingerne er gemt.")).toBeVisible();

    const passwordRow = await db.appSetting.findUnique({ where: { key: "mail.smtp.password" } });
    expect(passwordRow?.encrypted).toBe(true);
    expect(passwordRow?.value).not.toContain(`e2e-pass-${suffix}`);

    await page.getByLabel("Send testmail til").fill(inviteeEmail);
    await page.getByRole("button", { name: "Send testmail" }).click();
    await expect(page.getByText(/Mailen kunne ikke sendes/)).toBeVisible({ timeout: 30_000 });

    await page.goto("/admin/team");
    await page.getByPlaceholder("person@firma.dk").fill(inviteeEmail);
    await page.getByRole("button", { name: "Send invitation" }).click();
    await expect(page.getByText(/mailen kunne ikke sendes/i)).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("button", { name: "Kopiér invitationslink" })).toBeVisible();

    await page.goto("/admin/settings");
    await page.getByRole("button", { name: "Fjern gemte mailindstillinger" }).click();
    await expect(page.getByText("De gemte mailindstillinger er fjernet.")).toBeVisible();
    expect(await db.appSetting.count({ where: { key: { startsWith: "mail." } } })).toBe(0);
  } finally {
    await db.appSetting.deleteMany({ where: { key: { startsWith: "mail." } } });
    await db.invite.deleteMany({ where: { email: inviteeEmail } });
    await db.auditLog.deleteMany({ where: { organizationId: organization.id } });
    await db.organization.delete({ where: { id: organization.id } });
    await db.user.delete({ where: { id: user.id } });
  }
});
