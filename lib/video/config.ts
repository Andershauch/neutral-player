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
  };
}

export async function getMuxConfig(): Promise<MuxConfig> {
  const stored = await readSettings([
    SETTING_KEYS.muxTokenId,
    SETTING_KEYS.muxTokenSecret,
    SETTING_KEYS.muxWebhookSecret,
  ]);
  return resolveMuxConfig(stored, process.env);
}
