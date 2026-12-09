import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOrgContextForSettings } from "@/lib/authz";
import { getRequestIdFromRequest, logApiError, logApiInfo } from "@/lib/observability";
import { parseMailSettingsInput } from "@/lib/settings/mail-settings-input";
import { clearMailSettings, getMailSettingsView, saveMailSettings } from "@/lib/settings/mail-settings";

async function audit(orgId: string, userId: string, action: string, target: string) {
  const actor = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, email: true } });
  await prisma.auditLog.create({
    data: { organizationId: orgId, userId, userName: actor?.name || actor?.email || null, action, target },
  });
}

export async function GET() {
  const orgCtx = await getOrgContextForSettings();
  if (!orgCtx) return NextResponse.json({ error: "Ingen adgang" }, { status: 403 });
  return NextResponse.json(await getMailSettingsView());
}

export async function PUT(req: Request) {
  const requestId = getRequestIdFromRequest(req);
  try {
    const orgCtx = await getOrgContextForSettings();
    if (!orgCtx) return NextResponse.json({ error: "Ingen adgang" }, { status: 403 });

    const current = await getMailSettingsView();
    const fromDb = current.source === "database";
    const parsed = parseMailSettingsInput(await req.json().catch(() => null), {
      hasResendApiKey: fromDb && Boolean(current.resend?.apiKeySet),
      hasSmtpPassword: fromDb && Boolean(current.smtp?.passwordSet),
    });
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

    await saveMailSettings(parsed.value);
    await audit(orgCtx.orgId, orgCtx.userId, "OPDATER_MAILINDSTILLINGER", `Mail: ${parsed.value.provider}`);
    logApiInfo(req, "Mail settings updated", { orgId: orgCtx.orgId, provider: parsed.value.provider });
    return NextResponse.json(await getMailSettingsView());
  } catch (error) {
    logApiError(req, "Mail settings update failed", error);
    const message = error instanceof Error ? error.message : "Ukendt fejl";
    return NextResponse.json({ error: message, requestId }, { status: 500 });
  }
}

/// Removes the mail settings saved in the app; environment variables, if any, apply again.
export async function DELETE(req: Request) {
  const requestId = getRequestIdFromRequest(req);
  try {
    const orgCtx = await getOrgContextForSettings();
    if (!orgCtx) return NextResponse.json({ error: "Ingen adgang" }, { status: 403 });

    await clearMailSettings();
    await audit(orgCtx.orgId, orgCtx.userId, "NULSTIL_MAILINDSTILLINGER", "Gemte mailindstillinger fjernet");
    return NextResponse.json(await getMailSettingsView());
  } catch (error) {
    logApiError(req, "Mail settings reset failed", error);
    const message = error instanceof Error ? error.message : "Ukendt fejl";
    return NextResponse.json({ error: message, requestId }, { status: 500 });
  }
}
