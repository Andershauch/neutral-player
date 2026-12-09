import type { Prisma } from "@prisma/client";
import { getMailConfig } from "@/lib/mail/config";
import type { MailProviderId } from "@/lib/mail/types";
import { SETTING_KEYS, writeSettings } from "@/lib/settings/store";
import type { MailSettingsInput } from "@/lib/settings/mail-settings-input";
import type { SettingSource } from "@/lib/video/config";

export interface MailSettingsView {
  source: SettingSource;
  provider: MailProviderId | null;
  from: string | null;
  resend: { apiKeySet: boolean } | null;
  smtp: { host: string; port: number; secure: boolean; user: string | null; passwordSet: boolean } | null;
}

/// What the settings page may show. Secrets never leave the server.
export async function getMailSettingsView(): Promise<MailSettingsView> {
  const config = await getMailConfig();
  return {
    source: config.source,
    provider: config.provider,
    from: config.from,
    resend: config.resend ? { apiKeySet: true } : null,
    smtp: config.smtp
      ? {
          host: config.smtp.host,
          port: config.smtp.port,
          secure: config.smtp.secure,
          user: config.smtp.user,
          passwordSet: Boolean(config.smtp.password),
        }
      : null,
  };
}

export async function saveMailSettings(input: MailSettingsInput, db?: Prisma.TransactionClient): Promise<void> {
  if (input.provider === "none") {
    await clearMailSettings(db);
    return;
  }
  if (input.provider === "resend") {
    await writeSettings(
      {
        [SETTING_KEYS.mailProvider]: "resend",
        [SETTING_KEYS.mailFrom]: input.from,
        [SETTING_KEYS.mailResendApiKey]: input.apiKey,
        [SETTING_KEYS.mailSmtpHost]: null,
        [SETTING_KEYS.mailSmtpPort]: null,
        [SETTING_KEYS.mailSmtpSecure]: null,
        [SETTING_KEYS.mailSmtpUser]: null,
        [SETTING_KEYS.mailSmtpPassword]: null,
      },
      db
    );
    return;
  }
  await writeSettings(
    {
      [SETTING_KEYS.mailProvider]: "smtp",
      [SETTING_KEYS.mailFrom]: input.from,
      [SETTING_KEYS.mailResendApiKey]: null,
      [SETTING_KEYS.mailSmtpHost]: input.host,
      [SETTING_KEYS.mailSmtpPort]: String(input.port),
      [SETTING_KEYS.mailSmtpSecure]: input.secure ? "true" : "false",
      [SETTING_KEYS.mailSmtpUser]: input.user,
      // Without a user there is no password to keep.
      [SETTING_KEYS.mailSmtpPassword]: input.user === null ? null : input.password,
    },
    db
  );
}

export async function clearMailSettings(db?: Prisma.TransactionClient): Promise<void> {
  await writeSettings(
    {
      [SETTING_KEYS.mailProvider]: null,
      [SETTING_KEYS.mailFrom]: null,
      [SETTING_KEYS.mailResendApiKey]: null,
      [SETTING_KEYS.mailSmtpHost]: null,
      [SETTING_KEYS.mailSmtpPort]: null,
      [SETTING_KEYS.mailSmtpSecure]: null,
      [SETTING_KEYS.mailSmtpUser]: null,
      [SETTING_KEYS.mailSmtpPassword]: null,
    },
    db
  );
}
