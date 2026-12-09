import { SETTING_KEYS, writeSettings } from "@/lib/settings/store";
import type { VideoSettingsInput } from "@/lib/settings/video-settings-input";
import { getMuxConfig, type SettingSource } from "@/lib/video/config";
import type { Prisma } from "@prisma/client";

export interface VideoSettingsView {
  provider: "mux";
  tokenId: { value: string | null; source: SettingSource };
  tokenSecret: { isSet: boolean; source: SettingSource };
  webhookSecret: { isSet: boolean; source: SettingSource };
  /// Only the key id is shown; the private key never leaves the server.
  signingKey: { keyId: string | null; source: SettingSource };
}

/// What the settings page may show. Secrets never leave the server.
export async function getVideoSettingsView(): Promise<VideoSettingsView> {
  const config = await getMuxConfig();
  return {
    provider: "mux",
    tokenId: { value: config.tokenId.value, source: config.tokenId.source },
    tokenSecret: { isSet: Boolean(config.tokenSecret.value), source: config.tokenSecret.source },
    webhookSecret: { isSet: Boolean(config.webhookSecret.value), source: config.webhookSecret.source },
    signingKey: { keyId: config.signingKey.value?.keyId ?? null, source: config.signingKey.source },
  };
}

export async function saveSigningKey(key: { keyId: string; privateKey: string } | null): Promise<void> {
  await writeSettings({
    [SETTING_KEYS.muxSigningKeyId]: key?.keyId ?? null,
    [SETTING_KEYS.muxSigningKeyPrivate]: key?.privateKey ?? null,
  });
}

export async function saveVideoSettings(input: VideoSettingsInput, db?: Prisma.TransactionClient): Promise<void> {
  await writeSettings(
    {
      [SETTING_KEYS.muxTokenId]: input.tokenId,
      [SETTING_KEYS.muxTokenSecret]: input.tokenId === null ? null : input.tokenSecret,
      [SETTING_KEYS.muxWebhookSecret]: input.webhookSecret,
    },
    db
  );
}

export async function clearVideoSettings(): Promise<void> {
  await writeSettings({
    [SETTING_KEYS.muxTokenId]: null,
    [SETTING_KEYS.muxTokenSecret]: null,
    [SETTING_KEYS.muxWebhookSecret]: null,
  });
  // The signing key has its own card and is removed separately.
}
