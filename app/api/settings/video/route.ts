import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOrgContextForSettings } from "@/lib/authz";
import { getRequestIdFromRequest, logApiError, logApiInfo } from "@/lib/observability";
import { parseVideoSettingsInput } from "@/lib/settings/video-settings-input";
import { clearVideoSettings, getVideoSettingsView, saveVideoSettings } from "@/lib/settings/video-settings";
import { findVideoProvider } from "@/lib/video";

async function audit(orgId: string, userId: string, action: string, target: string) {
  const actor = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, email: true } });
  await prisma.auditLog.create({
    data: { organizationId: orgId, userId, userName: actor?.name || actor?.email || null, action, target },
  });
}

export async function GET() {
  const orgCtx = await getOrgContextForSettings();
  if (!orgCtx) return NextResponse.json({ error: "Ingen adgang" }, { status: 403 });
  return NextResponse.json(await getVideoSettingsView());
}

export async function PUT(req: Request) {
  const requestId = getRequestIdFromRequest(req);
  try {
    const orgCtx = await getOrgContextForSettings();
    if (!orgCtx) return NextResponse.json({ error: "Ingen adgang" }, { status: 403 });

    const current = await getVideoSettingsView();
    const parsed = parseVideoSettingsInput(await req.json().catch(() => null), {
      hasTokenSecret: current.tokenSecret.source === "database",
    });
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

    await saveVideoSettings(parsed.value);
    await audit(orgCtx.orgId, orgCtx.userId, "OPDATER_VIDEOINDSTILLINGER", "Mux-indstillinger opdateret");
    logApiInfo(req, "Video settings updated", { orgId: orgCtx.orgId });

    return NextResponse.json(await getVideoSettingsView());
  } catch (error) {
    logApiError(req, "Video settings update failed", error);
    const message = error instanceof Error ? error.message : "Ukendt fejl";
    return NextResponse.json({ error: message, requestId }, { status: 500 });
  }
}

/// Removes the settings saved in the app; MUX_* environment variables, if any, apply again.
export async function DELETE(req: Request) {
  const requestId = getRequestIdFromRequest(req);
  try {
    const orgCtx = await getOrgContextForSettings();
    if (!orgCtx) return NextResponse.json({ error: "Ingen adgang" }, { status: 403 });

    await clearVideoSettings();
    await audit(orgCtx.orgId, orgCtx.userId, "NULSTIL_VIDEOINDSTILLINGER", "Gemte Mux-indstillinger fjernet");
    return NextResponse.json(await getVideoSettingsView());
  } catch (error) {
    logApiError(req, "Video settings reset failed", error);
    const message = error instanceof Error ? error.message : "Ukendt fejl";
    return NextResponse.json({ error: message, requestId }, { status: 500 });
  }
}

/// Checks that the current credentials are accepted by the provider.
export async function POST() {
  const orgCtx = await getOrgContextForSettings();
  if (!orgCtx) return NextResponse.json({ error: "Ingen adgang" }, { status: 403 });

  const provider = await findVideoProvider();
  if (!provider) {
    return NextResponse.json({ ok: false, error: "Der er ingen Mux-nøgler at teste." }, { status: 400 });
  }
  try {
    await provider.checkConnection();
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, error: "Mux afviste nøglerne. Tjek token ID og secret." }, { status: 400 });
  }
}
