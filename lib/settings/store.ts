import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { decryptSettingValue, encryptSettingValue } from "@/lib/settings/crypto";

export const SETTING_KEYS = {
  muxTokenId: "video.mux.tokenId",
  muxTokenSecret: "video.mux.tokenSecret",
  muxWebhookSecret: "video.mux.webhookSecret",
  muxSigningKeyId: "video.mux.signingKeyId",
  muxSigningKeyPrivate: "video.mux.signingKeyPrivate",
  mailProvider: "mail.provider",
  mailFrom: "mail.from",
  mailResendApiKey: "mail.resend.apiKey",
  mailSmtpHost: "mail.smtp.host",
  mailSmtpPort: "mail.smtp.port",
  mailSmtpSecure: "mail.smtp.secure",
  mailSmtpUser: "mail.smtp.user",
  mailSmtpPassword: "mail.smtp.password",
  brandingShowProductName: "branding.showProductName",
} as const;

export type SettingKey = (typeof SETTING_KEYS)[keyof typeof SETTING_KEYS];

/// Keys whose values are encrypted at rest.
const SECRET_KEYS = new Set<SettingKey>([
  SETTING_KEYS.muxTokenSecret,
  SETTING_KEYS.muxWebhookSecret,
  SETTING_KEYS.muxSigningKeyPrivate,
  SETTING_KEYS.mailResendApiKey,
  SETTING_KEYS.mailSmtpPassword,
]);

type Db = Prisma.TransactionClient | typeof prisma;

/// Returns the stored values for the given keys. Missing keys, and secrets that
/// can no longer be decrypted (e.g. after NEXTAUTH_SECRET was rotated), are
/// returned as null so callers fall back to environment variables.
export async function readSettings(keys: SettingKey[]): Promise<Partial<Record<SettingKey, string>>> {
  const rows = await prisma.appSetting.findMany({ where: { key: { in: keys } } });
  const result: Partial<Record<SettingKey, string>> = {};
  for (const row of rows) {
    try {
      result[row.key as SettingKey] = row.encrypted ? decryptSettingValue(row.value) : row.value;
    } catch (error) {
      console.warn(
        JSON.stringify({
          level: "warn",
          message: "Stored setting could not be decrypted; ignoring it.",
          key: row.key,
          error: error instanceof Error ? error.message : String(error),
        })
      );
    }
  }
  return result;
}

/// Writes settings. A value of null removes the setting; undefined leaves it unchanged.
export async function writeSettings(
  values: Partial<Record<SettingKey, string | null>>,
  db: Db = prisma
): Promise<void> {
  for (const [key, value] of Object.entries(values) as Array<[SettingKey, string | null | undefined]>) {
    if (value === undefined) continue;
    if (value === null) {
      await db.appSetting.deleteMany({ where: { key } });
      continue;
    }
    const encrypted = SECRET_KEYS.has(key);
    const stored = encrypted ? encryptSettingValue(value) : value;
    await db.appSetting.upsert({
      where: { key },
      create: { key, value: stored, encrypted },
      update: { value: stored, encrypted },
    });
  }
}
