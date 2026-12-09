import { prisma } from "@/lib/prisma";
import { findVideoProvider } from "@/lib/video";
import { detectDirectVideoFormat } from "@/lib/video/direct-url";
import { buildLinkPlaybackPath, PLAYBACK_TOKEN_TTL_SECONDS } from "@/lib/video/playback-tokens";
import type { VideoProvider } from "@/lib/video/types";

/// Turns the versions of an internal project into short-lived, signed playback
/// sources for the embed player. The public Mux playback id and the real video
/// URL never reach the page. A version that cannot be signed (e.g. no signing
/// key yet) is left out rather than played unprotected.

export interface InternalPlaybackVariant {
  id: string;
  muxPlaybackId: string | null;
  muxAssetId: string | null;
  muxSignedPlaybackId: string | null;
  sourceUrl: string | null;
}

export type SignedPlayback<T> = Omit<T, "muxAssetId" | "muxSignedPlaybackId"> & {
  muxPlaybackId: string | null;
  sourceUrl: string | null;
  playbackToken: string | null;
};

export async function signVariantsForInternalEmbed<T extends InternalPlaybackVariant>(
  variants: T[],
  nowSeconds: number = Math.floor(Date.now() / 1000)
): Promise<SignedPlayback<T>[]> {
  let provider: VideoProvider | null | undefined;
  const getProvider = async () => {
    if (provider === undefined) provider = await findVideoProvider();
    return provider;
  };

  const result: SignedPlayback<T>[] = [];
  for (const variant of variants) {
    const { muxAssetId, muxSignedPlaybackId, ...rest } = variant;
    try {
      if (variant.muxPlaybackId && muxAssetId) {
        const mux = await getProvider();
        if (!mux?.canSignPlayback) {
          logSkip(variant.id, "no signing key");
          continue;
        }
        let signedId = muxSignedPlaybackId;
        if (!signedId) {
          signedId = await mux.ensureSignedPlaybackId(muxAssetId);
          await prisma.variant.update({ where: { id: variant.id }, data: { muxSignedPlaybackId: signedId } });
        }
        const token = await mux.signPlaybackToken(signedId, PLAYBACK_TOKEN_TTL_SECONDS);
        result.push({ ...rest, muxPlaybackId: signedId, sourceUrl: null, playbackToken: token });
        continue;
      }

      const format = variant.sourceUrl ? detectDirectVideoFormat(variant.sourceUrl) : null;
      if (format) {
        result.push({
          ...rest,
          muxPlaybackId: null,
          sourceUrl: buildLinkPlaybackPath(variant.id, format, nowSeconds),
          playbackToken: null,
        });
      }
    } catch (error) {
      logSkip(variant.id, error instanceof Error ? error.message : String(error));
    }
  }
  return result;
}

function logSkip(variantId: string, reason: string) {
  console.warn(
    JSON.stringify({ level: "warn", message: "Internal embed: version left out, playback could not be signed.", variantId, reason })
  );
}
