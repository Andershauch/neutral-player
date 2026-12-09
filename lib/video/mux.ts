import Mux from "@mux/mux-node";
import { buildMuxSubtitleUrl, type SubtitleLanguageCode } from "@/lib/subtitles";
import type {
  CaptionRequestResult,
  CreatedUpload,
  PlaybackSource,
  SigningKey,
  UploadStatus,
  VideoProvider,
  VideoWebhookEvent,
} from "@/lib/video/types";
import { SigningKeyMissingError } from "@/lib/video/types";

export interface MuxCredentials {
  tokenId: string;
  tokenSecret: string;
  signingKey?: SigningKey | null;
}

interface PlaybackIdLike {
  id?: unknown;
  policy?: unknown;
}

/// The public playback id of an asset. Internal embeds add a signed id next to
/// it, so "the first id" is no longer necessarily the public one.
export function pickPublicPlaybackId(playbackIds: PlaybackIdLike[] | null | undefined): string | null {
  const ids = playbackIds ?? [];
  const isUsable = (p: PlaybackIdLike) => typeof p.id === "string" && p.id.length > 0;
  const publicId = ids.find((p) => isUsable(p) && p.policy === "public");
  if (publicId) return publicId.id as string;
  // Older payloads without a policy field: fall back to the first id that is not signed.
  const unsigned = ids.find((p) => isUsable(p) && p.policy !== "signed");
  return unsigned ? (unsigned.id as string) : null;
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
  private readonly signingKey: SigningKey | null;

  constructor(credentials: MuxCredentials) {
    this.client = new Mux({ tokenId: credentials.tokenId, tokenSecret: credentials.tokenSecret });
    this.signingKey = credentials.signingKey ?? null;
  }

  get canSignPlayback(): boolean {
    return this.signingKey !== null;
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
      playbackId: pickPublicPlaybackId(asset.playback_ids),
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

  async ensureSignedPlaybackId(assetId: string): Promise<string> {
    const asset = await this.client.video.assets.retrieve(assetId);
    const existing = asset.playback_ids?.find((p) => p.policy === "signed" && p.id);
    if (existing?.id) return existing.id;
    const created = await this.client.video.assets.createPlaybackId(assetId, { policy: "signed" });
    return created.id;
  }

  async rotatePublicPlaybackId(assetId: string): Promise<string> {
    const asset = await this.client.video.assets.retrieve(assetId);
    const created = await this.client.video.assets.createPlaybackId(assetId, { policy: "public" });
    for (const playback of asset.playback_ids ?? []) {
      if (playback.policy === "public" && playback.id && playback.id !== created.id) {
        await this.client.video.assets.deletePlaybackId(assetId, playback.id);
      }
    }
    return created.id;
  }

  async signPlaybackToken(signedPlaybackId: string, ttlSeconds: number): Promise<string> {
    if (!this.signingKey) throw new SigningKeyMissingError();
    return this.client.jwt.signPlaybackId(signedPlaybackId, {
      keyId: this.signingKey.keyId,
      keySecret: this.signingKey.privateKey,
      type: "video",
      expiration: `${ttlSeconds}s`,
    });
  }

  async createSigningKey(): Promise<SigningKey> {
    const key = await this.client.system.signingKeys.create();
    if (!key.id || !key.private_key) {
      throw new Error("Mux returnerede ikke en komplet signeringsnøgle.");
    }
    return { keyId: key.id, privateKey: key.private_key };
  }
}

/// Verifies the Mux webhook signature and returns the parsed event. Throws when
/// the signature or payload is invalid.
export function unwrapMuxWebhook(rawBody: string, headers: Headers, webhookSecret: string): VideoWebhookEvent {
  const mux = new Mux({ webhookSecret });
  return mux.webhooks.unwrap(rawBody, headers) as unknown as VideoWebhookEvent;
}
