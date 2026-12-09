import type { VideoProviderCapabilities } from "@/lib/video/types";

/// Direct URL video source: the variant points at a video file (MP4/WebM) or an
/// HLS playlist hosted elsewhere, e.g. on the organisation's own web server or
/// intranet. Nothing is uploaded or processed, so none of the provider features
/// (auto captions, signed playback, webhooks) apply. The URL is never fetched
/// by the server: it may only be reachable from the viewer's network, and
/// fetching user-supplied URLs server-side would invite SSRF.

export const DIRECT_URL_CAPABILITIES: VideoProviderCapabilities = {
  autoCaptions: false,
  signedPlayback: false,
  directUpload: false,
  webhooks: false,
};

export type DirectVideoFormat = "hls" | "file";

export const MAX_SOURCE_URL_LENGTH = 2000;

const FILE_EXTENSIONS = [".mp4", ".m4v", ".webm", ".mov"];
const HLS_EXTENSIONS = [".m3u8"];

export const SOURCE_URL_FORMAT_HINT =
  "Linket skal pege direkte på en videofil (.mp4, .m4v, .webm, .mov) eller en HLS-playliste (.m3u8).";

export type ParsedSourceUrl = { ok: true; url: string; format: DirectVideoFormat } | { ok: false; error: string };

export function detectDirectVideoFormat(url: string): DirectVideoFormat | null {
  let pathname: string;
  try {
    pathname = new URL(url).pathname.toLowerCase();
  } catch {
    return null;
  }
  if (HLS_EXTENSIONS.some((ext) => pathname.endsWith(ext))) return "hls";
  if (FILE_EXTENSIONS.some((ext) => pathname.endsWith(ext))) return "file";
  return null;
}

export function parseSourceUrl(raw: unknown): ParsedSourceUrl {
  if (typeof raw !== "string" || raw.trim().length === 0) {
    return { ok: false, error: "Indsæt et link til videoen." };
  }
  const trimmed = raw.trim();
  if (trimmed.length > MAX_SOURCE_URL_LENGTH) {
    return { ok: false, error: "Linket er for langt." };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: "Linket er ikke en gyldig adresse." };
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { ok: false, error: "Linket skal starte med https:// eller http://." };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: "Linket må ikke indeholde brugernavn eller adgangskode." };
  }

  const url = parsed.toString();
  const format = detectDirectVideoFormat(url);
  if (!format) {
    return { ok: false, error: SOURCE_URL_FORMAT_HINT };
  }
  return { ok: true, url, format };
}

/// Where a variant's video comes from. Mux wins if both are somehow set, since
/// a finished Mux upload is the more complete source (captions, thumbnails).
export type VariantVideoSource =
  | { kind: "mux"; playbackId: string }
  | { kind: "url"; url: string }
  | null;

export function getVariantVideoSource(variant: {
  muxPlaybackId: string | null;
  sourceUrl: string | null;
}): VariantVideoSource {
  if (variant.muxPlaybackId) return { kind: "mux", playbackId: variant.muxPlaybackId };
  if (variant.sourceUrl) return { kind: "url", url: variant.sourceUrl };
  return null;
}

/// Prisma filter for variants that can be played (a Mux playback id or a link).
export const PLAYABLE_VARIANT_WHERE = {
  OR: [{ muxPlaybackId: { not: null } }, { sourceUrl: { not: null } }],
};
