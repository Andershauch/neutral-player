/// Pure parsing of the video settings form (used by the settings API and /setup).
/// Secrets are write-only: an empty or missing secret means "keep what is stored".

export interface VideoSettingsInput {
  /// New token id, or null to remove it. Undefined leaves it unchanged.
  tokenId?: string | null;
  tokenSecret?: string;
  webhookSecret?: string;
}

export type VideoSettingsParse = { ok: true; value: VideoSettingsInput } | { ok: false; error: string };

const MAX_LENGTH = 500;

function readString(body: Record<string, unknown>, key: string): string | undefined {
  const value = body[key];
  return typeof value === "string" ? value.trim() : undefined;
}

export function parseVideoSettingsInput(
  raw: unknown,
  stored: { hasTokenSecret: boolean } = { hasTokenSecret: false }
): VideoSettingsParse {
  const body = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const tokenId = readString(body, "tokenId");
  const tokenSecret = readString(body, "tokenSecret") || undefined;
  const webhookSecret = readString(body, "webhookSecret") || undefined;

  for (const value of [tokenId, tokenSecret, webhookSecret]) {
    if (value && value.length > MAX_LENGTH) {
      return { ok: false, error: "En af værdierne er for lang." };
    }
  }

  if (tokenId && !tokenSecret && !stored.hasTokenSecret) {
    return { ok: false, error: "Angiv også Mux token secret." };
  }
  if (tokenSecret && !tokenId) {
    return { ok: false, error: "Angiv også Mux token ID." };
  }

  return {
    ok: true,
    value: {
      tokenId: tokenId === undefined ? undefined : tokenId || null,
      tokenSecret,
      webhookSecret,
    },
  };
}

export function hasAnyVideoSetting(input: VideoSettingsInput): boolean {
  return Boolean(input.tokenId || input.tokenSecret || input.webhookSecret);
}
