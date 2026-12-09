import { appendFileSync } from "fs";
import { createHash, randomBytes, randomUUID } from "crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";

/// Automated WCAG 2.1 A/AA checks (axe-core) on the citizen-facing embed, the
/// public pages and the main admin pages. Serious and critical violations fail
/// the test. axe finds roughly a third of WCAG problems; see docs/wcag-gennemgang.md
/// for what was checked by hand and what still needs a screen reader test.

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL);
const prisma = hasDatabaseUrl ? new PrismaClient() : null;
const TEST_PASSWORD = "Password123!";
const VIDEO_URL = "https://example.com/neutralplayer-e2e/wcag.mp4";
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

const TRANSCRIPT = {
  languageName: "Dansk",
  summary: "Læs videoen som tekst",
  speaker: "Fortæller",
  sections: [
    {
      heading: "Velkommen",
      blocks: [
        { type: "visual", text: "Kommunens logo vises." },
        { type: "speech", text: "Velkommen til videoen.", cues: [1, 1] },
      ],
    },
  ],
};
const EXTRA_LANGUAGES = ["en", "pl", "ar", "fa", "de", "fo", "gl"];
const VTT = "WEBVTT\n\n1\n00:00:00.000 --> 00:00:02.000\nVelkommen til videoen.\n";

async function expectNoSeriousViolations(page: Page, name: string) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  if (process.env.A11Y_DUMP) {
    appendFileSync(process.env.A11Y_DUMP, JSON.stringify({ name, violations: results.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => ({ id: v.id, nodes: v.nodes.map((n) => ({ t: n.target.join(" "), html: n.html.slice(0, 200), msg: n.failureSummary?.slice(0, 300) })) })) }) + "\n");
  }
  const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  const summary = serious.map(
    (v) => `${v.id} (${v.impact}): ${v.help}\n    ${v.nodes.map((n) => n.target.join(" ")).slice(0, 5).join("\n    ")}`
  );
  expect.soft(summary, `${name}: WCAG-fejl fundet af axe`).toEqual([]);
}

test.describe("WCAG (axe)", () => {
  test.skip(!hasDatabaseUrl, "Kræver DATABASE_URL.");

  const suffix = randomUUID().slice(0, 8);
  const email = `e2e-wcag-${suffix}@example.com`;
  const inviteToken = randomBytes(32).toString("hex");
  let userId = "";
  let organizationId = "";
  let embedId = "";

  test.beforeAll(async () => {
    const db = prisma!;
    const user = await db.user.create({
      data: { email, password: await hash(TEST_PASSWORD, 12), role: "admin" },
      select: { id: true },
    });
    userId = user.id;
    const organization = await db.organization.create({
      data: { name: `E2E WCAG ${suffix}`, users: { create: { userId: user.id, role: "owner" } } },
      select: { id: true },
    });
    organizationId = organization.id;
    const embed = await db.embed.create({
      data: {
        name: `E2E WCAG ${suffix}`,
        organizationId,
        allowedDomains: "*",
        groups: {
          create: {
            name: "Standard",
            variants: {
              create: [
                {
                  title: "Dansk",
                  lang: "da",
                  sortOrder: 0,
                  organizationId,
                  sourceUrl: VIDEO_URL,
                  transcript: TRANSCRIPT,
                  subtitles: {
                    create: {
                      languageCode: "da",
                      name: "Dansk",
                      source: "uploaded",
                      status: "ready",
                      vttContent: VTT,
                      organizationId,
                    },
                  },
                },
                { title: "Українська", lang: "uk", sortOrder: 1, organizationId, sourceUrl: VIDEO_URL },
                // More languages than fit on one line on a phone, including right-to-left ones.
                ...EXTRA_LANGUAGES.map((lang, index) => ({
                  title: lang,
                  lang,
                  sortOrder: index + 2,
                  organizationId,
                  sourceUrl: VIDEO_URL,
                })),
              ],
            },
          },
        },
      },
      select: { id: true },
    });
    embedId = embed.id;
    await db.invite.create({
      data: {
        organizationId,
        email: `e2e-wcag-invitee-${suffix}@example.com`,
        role: "editor",
        tokenHash: createHash("sha256").update(inviteToken).digest("hex"),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
  });

  test.afterAll(async () => {
    const db = prisma!;
    if (embedId) await db.embed.delete({ where: { id: embedId } });
    if (organizationId) {
      await db.auditLog.deleteMany({ where: { organizationId } });
      await db.organization.delete({ where: { id: organizationId } });
    }
    if (userId) await db.user.delete({ where: { id: userId } });
  });

  test("embed player, language switch, menus and text version", async ({ page }) => {
    // The video request never answers, so the player stays loaded with its controls.
    await page.route(VIDEO_URL, () => {});
    await page.goto(`/embed/${embedId}`);
    await expect(page.getByRole("button", { name: "Afspil video" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Undertekster" })).toBeVisible({ timeout: 15_000 });
    await expectNoSeriousViolations(page, "embed");

    // The language buttons fade out after a few seconds (before any mouse use), but come
    // back when they get keyboard focus.
    const languages = page.getByRole("group", { name: "Vælg sprog" });
    await expect(languages).toHaveCSS("opacity", "0", { timeout: 10_000 });
    await page.getByRole("button", { name: "Українська", exact: true }).focus();
    await expect(languages).toHaveCSS("opacity", "1");

    await page.getByRole("button", { name: "Undertekster" }).click();
    await expectNoSeriousViolations(page, "embed, undertekstmenu");
    await page.getByRole("button", { name: "Afspilningshastighed" }).click();
    await expectNoSeriousViolations(page, "embed, hastighedsmenu");

    // Keyboard: Escape closes a menu and returns focus to its button.
    const speedButton = page.getByRole("button", { name: /^Afspilningshastighed/ });
    await speedButton.focus();
    await page.keyboard.press("Escape");
    await expect(speedButton).toHaveAttribute("aria-expanded", "false");
    await page.keyboard.press("Enter");
    await expect(speedButton).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "0.75x" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(speedButton).toHaveAttribute("aria-expanded", "false");
    await expect(speedButton).toBeFocused();

    await page.getByRole("button", { name: "Læs videoen som tekst" }).click();
    await expect(page.getByRole("region", { name: "Læs videoen som tekst" })).toBeVisible();
    await expectNoSeriousViolations(page, "embed, tekstversion");
  });

  test("language buttons show full names and fit a 320px screen", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.route(VIDEO_URL, () => {});
    await page.goto(`/embed/${embedId}`);
    const languages = page.getByRole("group", { name: "Vælg sprog" });
    const danish = languages.getByRole("button", { name: "Dansk", exact: true });
    await expect(danish).toHaveAttribute("lang", "da");
    await expect(danish).toHaveAttribute("aria-pressed", "true");
    const arabic = languages.getByRole("button", { name: "العربية", exact: true });
    await expect(arabic).toHaveAttribute("lang", "ar");
    await expect(arabic).toHaveAttribute("dir", "rtl");
    await expect(languages.getByRole("button", { name: "فارسی", exact: true })).toHaveAttribute("dir", "rtl");
    await expect(languages.getByRole("button", { name: "Kalaallisut", exact: true })).toHaveAttribute("lang", "kl");

    // Every button is inside the screen (the list wraps instead of scrolling sideways).
    const buttons = languages.getByRole("button");
    await expect(buttons).toHaveCount(2 + EXTRA_LANGUAGES.length);
    for (const box of await buttons.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()))) {
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(320);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

    // Keyboard: Tab reaches the buttons in order and Enter picks a language.
    await danish.focus();
    await page.keyboard.press("Tab");
    await expect(languages.getByRole("button", { name: "Українська", exact: true })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(languages.getByRole("button", { name: "Українська", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expectNoSeriousViolations(page, "embed, 320 px");
  });

  test("public pages", async ({ page }) => {
    for (const path of ["/login", "/admin/login", "/unauthorized", "/side-findes-ikke", `/invite/${inviteToken}`]) {
      await page.goto(path);
      await expectNoSeriousViolations(page, path);
    }
  });

  test("admin pages", async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto("/login");
    await page.locator('input[type="email"]').fill(email);
    await page.locator('input[type="password"]').fill(TEST_PASSWORD);
    await page.getByRole("button", { name: /Log ind/i }).click();
    await page.waitForURL(/\/admin\/dashboard/, { timeout: 20_000 });
    for (const path of [
      "/admin/dashboard",
      "/admin/projects",
      `/admin/embed/${embedId}`,
      "/admin/team",
      "/admin/settings",
      "/admin/profile",
      "/admin/profile/branding",
    ]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await expectNoSeriousViolations(page, path);
    }

    // The branding editor warns about a colour that is too light for white button text.
    // Nothing is saved.
    await page.goto("/admin/profile/branding");
    const primary = page.getByLabel("Primary (hex-kode)", { exact: true });
    await primary.fill("#87a9f4");
    await expect(page.getByText("For lav kontrast til WCAG 2.1 AA:")).toBeVisible();
    await expect(page.getByText(/Hvid tekst på knapper \(Primary\)/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Gem kladde" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Udgiv" })).toBeDisabled();

    // The server refuses the same colours, so the rule cannot be bypassed.
    const current = (await (await page.request.get("/api/branding/theme")).json()) as {
      defaultTokens: { colors: Record<string, string> };
    };
    const response = await page.request.put("/api/branding/theme", {
      data: {
        name: "For lys",
        tokens: { ...current.defaultTokens, colors: { ...current.defaultTokens.colors, primary: "#87a9f4" } },
      },
    });
    expect(response.status()).toBe(400);
    const body = (await response.json()) as { error: string; details: string[] };
    expect(body.error).toContain("for lav kontrast");
    expect(body.details.join(" ")).toMatch(/Hvid tekst på knapper \(Primary\): \d+,\d+:1/);
  });
});
