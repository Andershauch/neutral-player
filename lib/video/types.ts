import type { SubtitleLanguageCode } from "@/lib/subtitles";

/// The video provider abstraction for uploaded video. Mux is the only
/// implementation; provider-specific ids are still stored in the Variant.mux*
/// columns. A variant can instead point at a direct URL (MP4/HLS hosted
/// elsewhere), which needs no provider: see lib/video/direct-url.ts.

export type VideoProviderId = "mux";

export interface VideoProviderCapabilities {
  /// The provider can generate subtitles from the audio track.
  autoCaptions: boolean;
  /// The provider can issue signed, short-lived playback URLs.
  signedPlayback: boolean;
  /// Browsers upload straight to the provider via a one-off upload URL.
  directUpload: boolean;
  /// The provider reports processing results via signed webhooks.
  webhooks: boolean;
}

export interface CreatedUpload {
  uploadId: string;
  uploadUrl: string;
}

export interface UploadStatus {
  /// Provider-native status, e.g. Mux "waiting" | "asset_created" | "errored".
  status: string;
  /// True once the upload has become an asset.
  assetCreated: boolean;
  assetId: string | null;
  playbackId: string | null;
}

export interface PlaybackSource {
  hlsUrl: string;
  thumbnailUrl: string;
}

export interface SigningKey {
  keyId: string;
  /// Base64-encoded PEM private key, as Mux returns it.
  privateKey: string;
}

export type CaptionRequestResult = { ok: true } | { ok: false; reason: "no-audio-track" };

export interface VideoWebhookEvent {
  id?: string;
  type?: string;
  data?: Record<string, unknown>;
}

export interface VideoProvider {
  readonly id: VideoProviderId;
  readonly capabilities: VideoProviderCapabilities;

  /// Throws when the credentials are rejected by the provider.
  checkConnection(): Promise<void>;
  createUpload(): Promise<CreatedUpload>;
  getUploadStatus(uploadId: string): Promise<UploadStatus>;
  deleteAsset(assetId: string): Promise<void>;
  playbackSource(playbackId: string): PlaybackSource;

  requestAutoCaptions(assetId: string, languageCode: SubtitleLanguageCode, name: string): Promise<CaptionRequestResult>;
  findTextTrackId(assetId: string, languageCode: string): Promise<string | null>;
  deleteTextTrack(assetId: string, trackId: string): Promise<void>;
  captionUrl(playbackId: string, trackId: string): string;

  /// Signed playback (internal embeds). `signPlaybackToken` throws
  /// SigningKeyMissingError when no signing key is configured.
  readonly canSignPlayback: boolean;
  ensureSignedPlaybackId(assetId: string): Promise<string>;
  /// Replaces the asset's public playback id with a new one, so links to the
  /// old id stop working. Returns the new public id.
  rotatePublicPlaybackId(assetId: string): Promise<string>;
  signPlaybackToken(signedPlaybackId: string, ttlSeconds: number): Promise<string>;
  createSigningKey(): Promise<SigningKey>;
}

export class SigningKeyMissingError extends Error {
  constructor(message = "Der er ingen signeringsnøgle til interne videoer. Opret en under Indstillinger.") {
    super(message);
  }
}

export class VideoProviderNotConfiguredError extends Error {
  constructor(message = "Videoudbyderen er ikke sat op. Angiv Mux-nøgler under Indstillinger.") {
    super(message);
  }
}
