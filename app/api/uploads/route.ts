import { NextResponse } from "next/server";
import { canEditContent } from "@/lib/authz";
import { findVideoProvider } from "@/lib/video";
import { buildRateLimitKey, checkRateLimit, rateLimitExceededResponse } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const uploadRateLimit = checkRateLimit({
      key: buildRateLimitKey("upload:create", req),
      max: 20,
      windowMs: 10 * 60 * 1000,
    });
    if (!uploadRateLimit.ok) {
      return rateLimitExceededResponse(uploadRateLimit);
    }

    const canEdit = await canEditContent();
    if (!canEdit) {
      return NextResponse.json({ error: "Ingen adgang" }, { status: 403 });
    }

    const provider = await findVideoProvider();
    if (!provider) {
      return NextResponse.json({ error: "Missing Mux credentials" }, { status: 500 });
    }

    const upload = await provider.createUpload();

    return NextResponse.json({ id: upload.uploadId, url: upload.uploadUrl });
  } catch (error) {
    const details = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: "Mux upload failed", details }, { status: 500 });
  }
}
