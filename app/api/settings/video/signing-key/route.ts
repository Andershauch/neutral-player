import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOrgContextForSettings } from "@/lib/authz";
import { getRequestIdFromRequest, logApiError, logApiInfo } from "@/lib/observability";
import { parseSigningKeyInput } from "@/lib/settings/video-settings-input";
import { getVideoSettingsView, saveSigningKey } from "@/lib/settings/video-settings";
import { findVideoProvider } from "@/lib/video";

/// The Mux signing key used for signed playback in internal projects.

async function audit(orgId: string, userId: string, action: string, target: string) {
  const actor = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, email: true } });
  await prisma.auditLog.create({
    data: { organizationId: orgId, userId, userName: actor?.name || actor?.email || null, action, target },
  });
}

/// Creates a new signing key at Mux and stores it. Needs a Mux token with the
/// "System" permission; without it the editor can paste a key by hand (PUT).
export async function POST(req: Request) {
  const requestId = getRequestIdFromRequest(req);
  const orgCtx = await getOrgContextForSettings();
  if (!orgCtx) return NextResponse.json({ error: "Ingen adgang" }, { status: 403 });

  const provider = await findVideoProvider();
  if (!provider) {
    return NextResponse.json({ error: "Angiv Mux-nøgler først." }, { status: 400 });
  }

  try {
    const key = await provider.createSigningKey();
    await saveSigningKey(key);
    await audit(orgCtx.orgId, orgCtx.userId, "OPRET_SIGNERINGSNOEGLE", `Mux-signeringsnøgle ${key.keyId} oprettet`);
    logApiInfo(req, "Mux signing key created", { orgId: orgCtx.orgId });
    return NextResponse.json(await getVideoSettingsView());
  } catch (error) {
    logApiError(req, "Mux signing key creation failed", error);
    return NextResponse.json(
      {
        error:
          "Mux kunne ikke oprette en nøgle. Tokenet mangler måske rettigheden System. Opret i stedet nøglen i Mux (Settings → Signing Keys) og indsæt den her.",
        requestId,
      },
      { status: 400 }
    );
  }
}

export async function PUT(req: Request) {
  const requestId = getRequestIdFromRequest(req);
  try {
    const orgCtx = await getOrgContextForSettings();
    if (!orgCtx) return NextResponse.json({ error: "Ingen adgang" }, { status: 403 });

    const parsed = parseSigningKeyInput(await req.json().catch(() => null));
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

    await saveSigningKey(parsed.value);
    await audit(orgCtx.orgId, orgCtx.userId, "OPDATER_SIGNERINGSNOEGLE", `Mux-signeringsnøgle ${parsed.value.keyId} gemt`);
    return NextResponse.json(await getVideoSettingsView());
  } catch (error) {
    logApiError(req, "Mux signing key save failed", error);
    const message = error instanceof Error ? error.message : "Ukendt fejl";
    return NextResponse.json({ error: message, requestId }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const requestId = getRequestIdFromRequest(req);
  try {
    const orgCtx = await getOrgContextForSettings();
    if (!orgCtx) return NextResponse.json({ error: "Ingen adgang" }, { status: 403 });

    await saveSigningKey(null);
    await audit(orgCtx.orgId, orgCtx.userId, "FJERN_SIGNERINGSNOEGLE", "Gemt Mux-signeringsnøgle fjernet");
    return NextResponse.json(await getVideoSettingsView());
  } catch (error) {
    logApiError(req, "Mux signing key removal failed", error);
    const message = error instanceof Error ? error.message : "Ukendt fejl";
    return NextResponse.json({ error: message, requestId }, { status: 500 });
  }
}
