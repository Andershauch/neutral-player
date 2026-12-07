import Mux from "@mux/mux-node";
import { buildMuxSubtitleUrl, type SubtitleLanguageCode } from "@/lib/subtitles";
import type {
  CaptionRequestResult,
  CreatedUpload,
  PlaybackSource,
  UploadStatus,
  VideoProvider,
  VideoWebhookEvent,
} from "@/lib/video/types";

export interface MuxCredentials {
  tokenId: string;
  tokenSecret: string;
}

export class MuxVideoProvider implements VideoProvider {
  readonly id = "mux" as const;
  readonly capabilities = {
    autoCaptions: true,
    signedPlayback: true,
    directUpload: true,
    webhooks: true,
  };

  private readonly client: Mux;

  constructor(credentials: MuxCredentials) {
    this.client = new Mux({ tokenId: credentials.tokenId, tokenSecret: credentials.tokenSecret });
  }

  async checkConnection(): Promise<void> {
    await this.client.video.assets.list({ limit: 1 });
  }

  async createUpload(): Promise<CreatedUpload> {
    const upload = await this.client.video.uploads.create({
      cors_origin: "*",
      new_asset_settings: {
        playback_policy: ["public"],
      },
    });
    return { uploadId: upload.id, uploadUrl: upload.url };
  }

  async getUploadStatus(uploadId: string): Promise<UploadStatus> {
    const upload = await this.client.video.uploads.retrieve(uploadId);
    const assetId = upload.asset_id ?? null;
    if (!assetId) {
      return { status: upload.status, assetCreated: false, assetId: null, playbackId: null };
    }
    const asset = await this.client.video.assets.retrieve(assetId);
    return {
      status: upload.status,
      assetCreated: upload.status === "asset_created",
      assetId,
      playbackId: asset.playback_ids?.[0]?.id ?? null,
    };
  }

  async deleteAsset(assetId: string): Promise<void> {
    await this.client.video.assets.delete(assetId);
  }

  playbackSource(playbackId: string): PlaybackSource {
    return {
      hlsUrl: `https://stream.mux.com/${playbackId}.m3u8`,
      thumbnailUrl: `https://image.mux.com/${playbackId}/thumbnail.jpg`,
    };
  }

  async requestAutoCaptions(assetId: string, languageCode: SubtitleLanguageCode, name: string): Promise<CaptionRequestResult> {
    // Subtitles are generated from the asset's audio track, so it has to be found first.
    const asset = await this.client.video.assets.retrieve(assetId);
    const audioTrack = asset.tracks?.find((track) => track.type === "audio");
    if (!audioTrack?.id) {
      return { ok: false, reason: "no-audio-track" };
    }
    await this.client.video.assets.generateSubtitles(assetId, audioTrack.id, {
      generated_subtitles: [{ language_code: languageCode, name }],
    });
    return { ok: true };
  }

  async findTextTrackId(assetId: string, languageCode: string): Promise<string | null> {
    const asset = await this.client.video.assets.retrieve(assetId);
    const track = asset.tracks?.find((t) => t.type === "text" && t.language_code === languageCode);
    return track?.id ?? null;
  }

  async deleteTextTrack(assetId: string, trackId: string): Promise<void> {
    await this.client.video.assets.deleteTrack(assetId, trackId);
  }

  captionUrl(playbackId: string, trackId: string): string {
    return buildMuxSubtitleUrl(playbackId, trackId);
  }
}

/// Verifies the Mux webhook signature and returns the parsed event. Throws when
/// the signature or payload is invalid.
export function unwrapMuxWebhook(rawBody: string, headers: Headers, webhookSecret: string): VideoWebhookEvent {
  const mux = new Mux({ webhookSecret });
  return mux.webhooks.unwrap(rawBody, headers) as unknown as VideoWebhookEvent;
}
