import { NextResponse } from "next/server";
import { getVideoProvider } from "@/lib/video";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const uploadId = searchParams.get("uploadId");

  if (!uploadId) return NextResponse.json({ error: "Mangler ID" }, { status: 400 });

  try {
    const status = await (await getVideoProvider()).getUploadStatus(uploadId);

    // An asset id means the upload has been processed.
    if (status.assetId) {
      return NextResponse.json({ playbackId: status.playbackId ?? undefined });
    }

    return NextResponse.json({ error: "Videoen behandles stadig..." }, { status: 202 });

  } catch {
    return NextResponse.json({ error: "Kunne ikke finde video" }, { status: 500 });
  }
}
