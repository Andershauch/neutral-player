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

export type SigningKeyParse = { ok: true; value: { keyId: string; privateKey: string } } | { ok: false; error: string };

/// A Mux signing key entered by hand: the key id and the base64-encoded private
/// key exactly as Mux shows them when the key is created.
export function parseSigningKeyInput(raw: unknown): SigningKeyParse {
  const body = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const keyId = readString(body, "keyId") ?? "";
  const privateKey = (readString(body, "privateKey") ?? "").replace(/\s+/g, "");
  if (!keyId || !privateKey) {
    return { ok: false, error: "Angiv både nøgle-ID og privat nøgle." };
  }
  if (keyId.length > MAX_LENGTH || !/^[A-Za-z0-9]+$/.test(keyId)) {
    return { ok: false, error: "Nøgle-ID'et ser ikke rigtigt ud." };
  }
  if (privateKey.length > 10_000 || !/^[A-Za-z0-9+/]+=*$/.test(privateKey)) {
    return { ok: false, error: "Den private nøgle skal indsættes, som Mux viser den (base64)." };
  }
  const decoded = Buffer.from(privateKey, "base64").toString("utf8");
  if (!decoded.includes("PRIVATE KEY-----")) {
    return { ok: false, error: "Den private nøgle skal indsættes, som Mux viser den (base64)." };
  }
  return { ok: true, value: { keyId, privateKey } };
}

export function hasAnyVideoSetting(input: VideoSettingsInput): boolean {
  return Boolean(input.tokenId || input.tokenSecret || input.webhookSecret);
}
