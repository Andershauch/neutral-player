import { readSettings, SETTING_KEYS } from "@/lib/settings/store";

export type SettingSource = "database" | "env" | "none";

export interface ResolvedValue {
  value: string | null;
  source: SettingSource;
}

export interface MuxConfig {
  tokenId: ResolvedValue;
  tokenSecret: ResolvedValue;
  webhookSecret: ResolvedValue;
  /// Signing key for signed playback (internal embeds). Resolved as a pair, so a
  /// key id from one place is never combined with a private key from another.
  signingKey: { value: { keyId: string; privateKey: string } | null; source: SettingSource };
}

function resolve(stored: string | undefined, envValue: string | undefined): ResolvedValue {
  if (stored) return { value: stored, source: "database" };
  if (envValue) return { value: envValue, source: "env" };
  return { value: null, source: "none" };
}

/// Mux settings saved in the app win; the old environment variables remain a
/// fallback so existing installs keep working unchanged.
export function resolveMuxConfig(
  stored: Partial<Record<string, string>>,
  env: Partial<Record<string, string | undefined>>
): MuxConfig {
  return {
    tokenId: resolve(stored[SETTING_KEYS.muxTokenId], env.MUX_TOKEN_ID),
    tokenSecret: resolve(stored[SETTING_KEYS.muxTokenSecret], env.MUX_TOKEN_SECRET),
    webhookSecret: resolve(stored[SETTING_KEYS.muxWebhookSecret], env.MUX_WEBHOOK_SECRET),
    signingKey: resolveSigningKey(
      stored[SETTING_KEYS.muxSigningKeyId],
      stored[SETTING_KEYS.muxSigningKeyPrivate],
      env.MUX_SIGNING_KEY,
      env.MUX_PRIVATE_KEY
    ),
  };
}

function resolveSigningKey(
  storedId: string | undefined,
  storedPrivate: string | undefined,
  envId: string | undefined,
  envPrivate: string | undefined
): MuxConfig["signingKey"] {
  if (storedId && storedPrivate) return { value: { keyId: storedId, privateKey: storedPrivate }, source: "database" };
  if (envId && envPrivate) return { value: { keyId: envId, privateKey: envPrivate }, source: "env" };
  return { value: null, source: "none" };
}

export async function getMuxConfig(): Promise<MuxConfig> {
  const stored = await readSettings([
    SETTING_KEYS.muxTokenId,
    SETTING_KEYS.muxTokenSecret,
    SETTING_KEYS.muxWebhookSecret,
    SETTING_KEYS.muxSigningKeyId,
    SETTING_KEYS.muxSigningKeyPrivate,
  ]);
  return resolveMuxConfig(stored, process.env);
}
