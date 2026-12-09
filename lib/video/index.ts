import { getMuxConfig } from "@/lib/video/config";
import { MuxVideoProvider } from "@/lib/video/mux";
import { VideoProviderNotConfiguredError, type VideoProvider } from "@/lib/video/types";

export * from "@/lib/video/types";
export * from "@/lib/video/direct-url";

/// Returns the configured video provider, or null when no credentials exist.
/// Settings are read per call, so changes on the settings page apply at once.
export async function findVideoProvider(): Promise<VideoProvider | null> {
  const config = await getMuxConfig();
  if (!config.tokenId.value || !config.tokenSecret.value) return null;
  return new MuxVideoProvider({
    tokenId: config.tokenId.value,
    tokenSecret: config.tokenSecret.value,
    signingKey: config.signingKey.value,
  });
}

export async function getVideoProvider(): Promise<VideoProvider> {
  const provider = await findVideoProvider();
  if (!provider) throw new VideoProviderNotConfiguredError();
  return provider;
}

export async function getVideoWebhookSecret(): Promise<string | null> {
  const config = await getMuxConfig();
  return config.webhookSecret.value;
}
