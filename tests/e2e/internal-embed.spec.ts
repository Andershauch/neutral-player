import { randomUUID } from "crypto";
import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL);
const prisma = hasDatabaseUrl ? new PrismaClient() : null;
const TEST_PASSWORD = "Password123!";
const VIDEO_URL = "https://example.com/neutralplayer-e2e/intern.mp4";
const INTRANET = "intranet.e2e.test";

test.describe("Internal video", () => {
  test("plays only on approved domains and via short-lived signed links", async ({ page, request }) => {
    test.skip(!hasDatabaseUrl, "Internal video E2E kræver DATABASE_URL.");
    test.setTimeout(120_000);

    const suffix = randomUUID().slice(0, 8);
    const email = `e2e-internal-${suffix}@example.com`;
    let userId: string | null = null;
    let organizationId: string | null = null;
    let embedId: string | null = null;
    try {
      const db = requirePrisma();
      const user = await db.user.create({
        data: { email, password: await hash(TEST_PASSWORD, 12), role: "admin" },
        select: { id: true },
      });
      userId = user.id;
      const organization = await db.organization.create({
        data: { name: `E2E Org ${suffix}`, users: { create: { userId: user.id, role: "owner" } } },
        select: { id: true },
      });
      organizationId = organization.id;
      const embed = await db.embed.create({
        data: {
          name: `E2E Intern ${suffix}`,
          organizationId: organization.id,
          allowedDomains: "*",
          groups: {
            create: {
              name: "Standard",
              variants: {
                create: { title: "Dansk", lang: "da", organizationId: organization.id, sourceUrl: VIDEO_URL },
              },
            },
          },
        },
        select: { id: true, groups: { select: { variants: { select: { id: true } } } } },
      });
      embedId = embed.id;
      const variantId = embed.groups[0].variants[0].id;

      // The editor refuses "internal" without an explicit domain, then accepts it.
      await page.goto("/login");
      await page.locator('input[type="email"]').fill(email);
      await page.locator('input[type="password"]').fill(TEST_PASSWORD);
      await page.getByRole("button", { name: /Log ind/i }).click();
      await page.waitForURL(/\/admin\/dashboard/, { timeout: 20_000 });
      await page.goto(`/admin/embed/${embed.id}`);
      await page.getByRole("button", { name: /tilladte domæner/i }).click();
      await page.getByLabel(/intern video/i).check();
      await page.getByRole("button", { name: /gem domæner/i }).click();
      await expect(page.getByText(/mindst ét godkendt domæne/i)).toBeVisible();

      await page.getByPlaceholder("example.com, shop.example.com").fill(INTRANET);
      await page.getByRole("button", { name: /gem domæner/i }).click();
      await expect
        .poll(async () => (await db.embed.findUnique({ where: { id: embed.id }, select: { isInternal: true } }))?.isInternal)
        .toBe(true);

      // Another site gets nothing; a missing referer gets nothing.
      const blocked = await request.get(`/embed/${embed.id}`, { headers: { referer: "https://other.example/" } });
      expect(await blocked.text()).toContain("Afspilning er ikke tilladt");
      const noReferer = await request.get(`/embed/${embed.id}`, { headers: { "sec-fetch-site": "cross-site" } });
      expect(await noReferer.text()).toContain("Afspilning er ikke tilladt");

      // The intranet gets a signed link, never the real URL.
      const allowed = await request.get(`/embed/${embed.id}`, { headers: { referer: `https://${INTRANET}/side` } });
      const html = await allowed.text();
      expect(html).not.toContain(VIDEO_URL);
      // The path sits in the serialized page data, where "&" is escaped.
      const prefix = `/api/play/${variantId}/video.mp4?exp=`;
      const at = html.indexOf(prefix);
      expect(at, "signed playback path in the embed").toBeGreaterThan(-1);
      const tail = html.slice(at + prefix.length, at + prefix.length + 200).replace(/\\u0026|&amp;/g, "&");
      const parsed = /^(\d+)&sig=([A-Za-z0-9_-]+)/.exec(tail);
      expect(parsed, "exp and sig in the signed path").not.toBeNull();
      const [, exp, sig] = parsed as RegExpExecArray;

      const redirect = await request.get(`/api/play/${variantId}/video.mp4?exp=${exp}&sig=${sig}`, { maxRedirects: 0 });
      expect(redirect.status()).toBe(302);
      expect(redirect.headers()["location"]).toBe(VIDEO_URL);

      const tampered = await request.get(`/api/play/${variantId}/video.mp4?exp=${Number(exp) + 60}&sig=${sig}`, {
        maxRedirects: 0,
      });
      expect(tampered.status()).toBe(403);
      const wrongFile = await request.get(`/api/play/${variantId}/video.m3u8?exp=${exp}&sig=${sig}`, { maxRedirects: 0 });
      expect(wrongFile.status()).toBe(404);
    } finally {
      const db = requirePrisma();
      // Embed.organizationId is SetNull on delete, so the embed must go first.
      if (embedId) await db.embed.delete({ where: { id: embedId } });
      if (organizationId) {
        await db.auditLog.deleteMany({ where: { organizationId } });
        await db.organization.delete({ where: { id: organizationId } });
      }
      if (userId) await db.user.delete({ where: { id: userId } });
    }
  });
});

function requirePrisma() {
  if (!prisma) throw new Error("DATABASE_URL mangler for internal video E2E.");
  return prisma;
}
