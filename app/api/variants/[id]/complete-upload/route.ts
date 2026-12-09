import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOrgContextForContentEdit } from "@/lib/authz";
import { getVideoProvider } from "@/lib/video";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const orgCtx = await getOrgContextForContentEdit();
    if (!orgCtx) {
      return NextResponse.json({ error: "Ingen adgang" }, { status: 403 });
    }

    const { uploadId } = await req.json();
    const { id } = await params;
    const variant = await prisma.variant.findFirst({
      where: { id, organizationId: orgCtx.orgId },
      select: { id: true },
    });
    if (!variant) {
      return NextResponse.json({ error: "Variant ikke fundet" }, { status: 404 });
    }

    const { assetId, playbackId } = await (await getVideoProvider()).getUploadStatus(uploadId);

    if (!assetId) {
      return NextResponse.json({ error: "Asset ikke klar endnu" }, { status: 400 });
    }

    const updatedVariant = await prisma.variant.update({
      where: { id: variant.id },
      data: {
        muxAssetId: assetId,
        muxPlaybackId: playbackId ?? undefined,
        muxUploadId: uploadId,
        // A new asset needs its own signed playback id (created on demand).
        muxSignedPlaybackId: null,
      },
    });

    return NextResponse.json(updatedVariant);
  } catch {
    return NextResponse.json({ error: "Fejl ved opdatering" }, { status: 500 });
  }
}
