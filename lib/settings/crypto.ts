import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

/// Settings secrets (e.g. video provider credentials) are encrypted at rest with
/// AES-256-GCM. The key is derived from the installation secret in .env
/// (NEXTAUTH_SECRET), so the database alone never reveals them. Rotating that
/// secret makes stored secrets unreadable; they must then be entered again.

const FORMAT_VERSION = "v1";
const KEY_LABEL = "neutralplayer:app-settings:v1";

export class SettingsSecretMissingError extends Error {
  constructor() {
    super("NEXTAUTH_SECRET mangler, så indstillinger kan ikke krypteres eller læses.");
  }
}

function deriveKey(secret: string): Buffer {
  return createHash("sha256").update(KEY_LABEL).update("\0").update(secret).digest();
}

export function getSettingsSecret(): string {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new SettingsSecretMissingError();
  return secret;
}

export function encryptSettingValue(plain: string, secret: string = getSettingsSecret()): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", deriveKey(secret), iv);
  const ciphertext = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [FORMAT_VERSION, iv.toString("base64"), tag.toString("base64"), ciphertext.toString("base64")].join(":");
}

export function decryptSettingValue(payload: string, secret: string = getSettingsSecret()): string {
  const [version, iv, tag, ciphertext] = payload.split(":");
  if (version !== FORMAT_VERSION || !iv || !tag || ciphertext === undefined) {
    throw new Error("Ukendt format for krypteret indstilling.");
  }
  const decipher = createDecipheriv("aes-256-gcm", deriveKey(secret), Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(ciphertext, "base64")), decipher.final()]).toString("utf8");
}
