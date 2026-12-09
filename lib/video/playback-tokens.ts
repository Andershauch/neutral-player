import { createHash, createHmac, timingSafeEqual } from "crypto";
import { getSettingsSecret } from "@/lib/settings/crypto";
import type { DirectVideoFormat } from "@/lib/video/direct-url";

/// Short-lived, signed playback links for internal embeds.
///
/// For a version that uses a direct link, the embed never shows the real URL.
/// It gets /api/play/<variantId>/video.<ext>?exp=…&sig=… instead, which
/// redirects to the real URL while the signature is valid. Once the browser
/// follows the redirect it knows the real URL, so this limits casual sharing of
/// the embed, not a determined viewer. Mux versions use Mux's own signed
/// playback tokens (see MuxVideoProvider.signPlaybackToken).

/// How long a playback link or token is valid. Long enough to watch a long
/// video and switch language without reloading; a reload issues new ones.
export const PLAYBACK_TOKEN_TTL_SECONDS = 2 * 60 * 60;

function deriveKey(secret: string): Buffer {
  return createHash("sha256").update(`neutralplayer:playback-link:v1\0${secret}`).digest();
}

function signature(variantId: string, exp: number, secret: string): string {
  return createHmac("sha256", deriveKey(secret)).update(`${variantId}.${exp}`).digest("base64url");
}

export function signLinkPlayback(
  variantId: string,
  nowSeconds: number,
  secret: string = getSettingsSecret(),
  ttlSeconds: number = PLAYBACK_TOKEN_TTL_SECONDS
): { exp: number; sig: string } {
  const exp = nowSeconds + ttlSeconds;
  return { exp, sig: signature(variantId, exp, secret) };
}

export function verifyLinkPlayback(
  variantId: string,
  rawExp: string | null,
  sig: string | null,
  nowSeconds: number,
  secret: string = getSettingsSecret()
): boolean {
  if (!rawExp || !sig || !/^\d{1,12}$/.test(rawExp)) return false;
  const exp = Number(rawExp);
  if (exp < nowSeconds) return false;
  const expected = Buffer.from(signature(variantId, exp, secret));
  const given = Buffer.from(sig);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export function linkPlaybackFileName(format: DirectVideoFormat): string {
  // The extension tells the player whether to use HLS or play a file.
  return format === "hls" ? "video.m3u8" : "video.mp4";
}

export function buildLinkPlaybackPath(
  variantId: string,
  format: DirectVideoFormat,
  nowSeconds: number,
  secret?: string
): string {
  const { exp, sig } = signLinkPlayback(variantId, nowSeconds, secret);
  return `/api/play/${encodeURIComponent(variantId)}/${linkPlaybackFileName(format)}?exp=${exp}&sig=${sig}`;
}
