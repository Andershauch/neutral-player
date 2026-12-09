import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOrgContextForSettings } from "@/lib/authz";
import { findMailTransport } from "@/lib/mail";
import { logApiError } from "@/lib/observability";
import { buildRateLimitKey, checkRateLimit, rateLimitExceededResponse } from "@/lib/rate-limit";

const EMAIL_PATTERN = /^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/;

/// Sends a test mail with the current settings, to the given address or to the
/// signed-in admin. Unlike normal sending, the provider's error is shown, so
/// the admin can see what is wrong.
export async function POST(req: Request) {
  const orgCtx = await getOrgContextForSettings();
  if (!orgCtx) return NextResponse.json({ error: "Ingen adgang" }, { status: 403 });

  const limit = checkRateLimit({ key: buildRateLimitKey("write:mail-test", req), max: 10, windowMs: 10 * 60 * 1000 });
  if (!limit.ok) return rateLimitExceededResponse(limit);

  const body = (await req.json().catch(() => ({}))) as { to?: unknown };
  const user = await prisma.user.findUnique({ where: { id: orgCtx.userId }, select: { email: true } });
  const to = typeof body.to === "string" && body.to.trim() ? body.to.trim() : user?.email ?? "";
  if (!EMAIL_PATTERN.test(to)) {
    return NextResponse.json({ error: "Angiv en gyldig modtageradresse." }, { status: 400 });
  }

  const transport = await findMailTransport();
  if (!transport) {
    return NextResponse.json({ error: "Mail er ikke sat op." }, { status: 400 });
  }

  try {
    await transport.send({
      to,
      subject: "Testmail fra videoplatformen",
      text: "Mailindstillingerne virker. Denne mail er sendt fra siden Indstillinger.",
      html: "<p>Mailindstillingerne virker. Denne mail er sendt fra siden Indstillinger.</p>",
    });
    return NextResponse.json({ ok: true, to });
  } catch (error) {
    logApiError(req, "Test mail failed", error);
    const detail = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: `Mailen kunne ikke sendes: ${detail.slice(0, 300)}` }, { status: 400 });
  }
}
