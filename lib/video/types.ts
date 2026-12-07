import type { SubtitleLanguageCode } from "@/lib/subtitles";

/// The video provider abstraction. Mux is the first implementation; a direct
/// URL provider (MP4/HLS) follows in a later phase. Provider-specific ids are
/// still stored in the Variant.mux* columns for now.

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
}

export class VideoProviderNotConfiguredError extends Error {
  constructor(message = "Videoudbyderen er ikke sat op. Angiv Mux-nøgler under Indstillinger.") {
    super(message);
  }
}
