import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { detectDirectVideoFormat } from "@/lib/video/direct-url";
import { linkPlaybackFileName, verifyLinkPlayback } from "@/lib/video/playback-tokens";

/// Signed playback link for internal versions that use a direct video URL.
/// Redirects to the real URL while the signature is valid; see
/// lib/video/playback-tokens.ts for what this does and does not protect.
export async function GET(req: Request, { params }: { params: Promise<{ variantId: string; file: string }> }) {
  const { variantId, file } = await params;
  const url = new URL(req.url);
  const nowSeconds = Math.floor(Date.now() / 1000);

  if (!verifyLinkPlayback(variantId, url.searchParams.get("exp"), url.searchParams.get("sig"), nowSeconds)) {
    return new NextResponse("Linket er udløbet eller ugyldigt.", {
      status: 403,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const variant = await prisma.variant.findUnique({
    where: { id: variantId },
    select: { sourceUrl: true },
  });
  const format = variant?.sourceUrl ? detectDirectVideoFormat(variant.sourceUrl) : null;
  if (!variant?.sourceUrl || !format || linkPlaybackFileName(format) !== file) {
    return new NextResponse("Videoen blev ikke fundet.", {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }

  return new NextResponse(null, {
    status: 302,
    headers: {
      Location: variant.sourceUrl,
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
