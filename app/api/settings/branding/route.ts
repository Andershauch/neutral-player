import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOrgContextForSettings } from "@/lib/authz";
import { SETTING_KEYS, writeSettings } from "@/lib/settings/store";

/// Whether public pages may show "Drevet af Neutralplayer". Off by default (white-label).
export async function PUT(req: Request) {
  const orgCtx = await getOrgContextForSettings();
  if (!orgCtx) return NextResponse.json({ error: "Ingen adgang" }, { status: 403 });

  const body = (await req.json().catch(() => null)) as { showProductName?: unknown } | null;
  if (typeof body?.showProductName !== "boolean") {
    return NextResponse.json({ error: "Mangler showProductName." }, { status: 400 });
  }

  await writeSettings({ [SETTING_KEYS.brandingShowProductName]: body.showProductName ? "true" : null });
  const actor = await prisma.user.findUnique({ where: { id: orgCtx.userId }, select: { name: true, email: true } });
  await prisma.auditLog.create({
    data: {
      organizationId: orgCtx.orgId,
      userId: orgCtx.userId,
      userName: actor?.name || actor?.email || null,
      action: "OPDATER_PRODUKTNAVN",
      target: body.showProductName ? "Produktnavn vises" : "Produktnavn skjules",
    },
  });
  return NextResponse.json({ showProductName: body.showProductName });
}
