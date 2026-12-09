import { randomUUID } from "crypto";
import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL);
const prisma = hasDatabaseUrl ? new PrismaClient() : null;
const TEST_PASSWORD = "Password123!";
// Never fetched by the server; the browser only tries to play it.
const VIDEO_URL = "https://example.com/neutralplayer-e2e/film.mp4";

test.describe("Direct video link", () => {
  test("a version can use a link instead of an upload and plays it in the embed", async ({ page }) => {
    test.skip(!hasDatabaseUrl, "Direct link E2E kræver DATABASE_URL.");
    test.setTimeout(120_000);

    const suffix = randomUUID().slice(0, 8);
    const email = `e2e-link-${suffix}@example.com`;
    const projectName = `E2E Link ${suffix}`;
    const variantTitle = "Dansk link";

    let userId: string | null = null;
    let organizationId: string | null = null;
    let embedId: string | null = null;
    try {
      const user = await requirePrisma().user.create({
        data: { email, password: await hash(TEST_PASSWORD, 12), role: "admin" },
        select: { id: true },
      });
      userId = user.id;
      const organization = await requirePrisma().organization.create({
        data: {
          name: `E2E Org ${suffix}`,
          users: { create: { userId: user.id, role: "owner" } },
        },
        select: { id: true },
      });
      organizationId = organization.id;

      await page.goto("/login");
      await page.locator('input[type="email"]').fill(email);
      await page.locator('input[type="password"]').fill(TEST_PASSWORD);
      await page.getByRole("button", { name: /Log ind/i }).click();
      await page.waitForURL(/\/admin\/dashboard/, { timeout: 20_000 });

      await page.getByRole("button", { name: /nyt projekt/i }).click();
      await page.getByPlaceholder(/sommerkampagne/i).fill(projectName);
      await page.getByRole("button", { name: /opret projekt og g.* til editor/i }).click();
      await page.waitForURL(/\/admin\/embed\//, { timeout: 20_000 });

      const embed = await waitForEmbed(organization.id, projectName);
      embedId = embed.id;

      await page.getByPlaceholder(/dansk version/i).fill(variantTitle);
      await page.getByRole("button", { name: /opret version/i }).click();
      await expect(page.getByRole("heading", { name: new RegExp(variantTitle, "i") })).toBeVisible();
      const variant = await waitForVariant(organization.id, embed.id, variantTitle);

      const linkField = page.getByLabel(/link til video/i);
      await linkField.fill("https://www.youtube.com/watch?v=abc");
      await page.getByRole("button", { name: /brug link/i }).click();
      await expect(page.getByText(/linket skal pege direkte/i).first()).toBeVisible();

      await linkField.fill(VIDEO_URL);
      await page.getByRole("button", { name: /brug link/i }).click();
      await expect(page.getByText(VIDEO_URL)).toBeVisible({ timeout: 20_000 });
      await expect(page.getByText(/video klar/i).first()).toBeVisible();

      const stored = await requirePrisma().variant.findUnique({
        where: { id: variant.id },
        select: { sourceUrl: true, muxPlaybackId: true },
      });
      expect(stored).toEqual({ sourceUrl: VIDEO_URL, muxPlaybackId: null });

      // The link does not exist, so answer it here: what matters is that the
      // embed's player asks the browser for exactly that URL.
      await page.route(VIDEO_URL, (route) => route.abort());
      const videoRequest = page.waitForRequest((req) => req.url() === VIDEO_URL, { timeout: 20_000 });
      await page.goto(`/embed/${embed.id}`);
      await expect(page.locator("main.np-themed")).toBeVisible();
      await videoRequest;
    } finally {
      // Embed.organizationId is SetNull on delete, so the embed must go first.
      if (embedId) {
        await requirePrisma().embed.delete({ where: { id: embedId } });
      }
      if (organizationId) {
        await requirePrisma().auditLog.deleteMany({ where: { organizationId } });
        await requirePrisma().organization.delete({ where: { id: organizationId } });
      }
      if (userId) {
        await requirePrisma().user.delete({ where: { id: userId } });
      }
    }
  });
});

async function waitForEmbed(organizationId: string, name: string) {
  const db = requirePrisma();
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const embed = await db.embed.findFirst({
      where: {
        organizationId,
        name,
      },
      select: { id: true },
      orderBy: { createdAt: "desc" },
    });
    if (embed) return embed;
    await sleep(250);
  }

  throw new Error(`Timed out waiting for embed ${name}`);
}

async function waitForVariant(organizationId: string, embedId: string, title: string) {
  const db = requirePrisma();
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const variant = await db.variant.findFirst({
      where: {
        organizationId,
        title,
        group: {
          embedId,
        },
      },
      select: { id: true },
      orderBy: { createdAt: "desc" },
    });
    if (variant) return variant;
    await sleep(250);
  }

  throw new Error(`Timed out waiting for variant ${title}`);
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function requirePrisma() {
  if (!prisma) {
    throw new Error("DATABASE_URL mangler for direct link E2E.");
  }

  return prisma;
}
