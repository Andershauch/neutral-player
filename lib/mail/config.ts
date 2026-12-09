import { readSettings, SETTING_KEYS, type SettingKey } from "@/lib/settings/store";
import type { SettingSource } from "@/lib/video/config";
import type { MailProviderId } from "@/lib/mail/types";

export interface MailConfig {
  /// Where the whole configuration comes from. Mail settings are resolved as a
  /// set, so a sender address from the app is never mixed with an API key from .env.
  source: SettingSource;
  provider: MailProviderId | null;
  from: string | null;
  resend: { apiKey: string } | null;
  smtp: { host: string; port: number; secure: boolean; user: string | null; password: string | null } | null;
}

export const MAIL_SETTING_KEYS: SettingKey[] = [
  SETTING_KEYS.mailProvider,
  SETTING_KEYS.mailFrom,
  SETTING_KEYS.mailResendApiKey,
  SETTING_KEYS.mailSmtpHost,
  SETTING_KEYS.mailSmtpPort,
  SETTING_KEYS.mailSmtpSecure,
  SETTING_KEYS.mailSmtpUser,
  SETTING_KEYS.mailSmtpPassword,
];

const NONE: MailConfig = { source: "none", provider: null, from: null, resend: null, smtp: null };

export function defaultSmtpPort(secure: boolean): number {
  return secure ? 465 : 587;
}

function parsePort(raw: string | undefined, secure: boolean): number {
  const port = raw ? Number(raw) : NaN;
  return Number.isInteger(port) && port > 0 && port < 65536 ? port : defaultSmtpPort(secure);
}

function build(
  provider: string | undefined,
  values: {
    from?: string;
    apiKey?: string;
    host?: string;
    port?: string;
    secure?: string;
    user?: string;
    password?: string;
  },
  source: SettingSource
): MailConfig | null {
  const from = values.from?.trim();
  if (!from) return null;
  if (provider === "resend" && values.apiKey) {
    return { source, provider: "resend", from, resend: { apiKey: values.apiKey }, smtp: null };
  }
  if (provider === "smtp" && values.host) {
    const secure = values.secure === "true";
    return {
      source,
      provider: "smtp",
      from,
      resend: null,
      smtp: {
        host: values.host,
        port: parsePort(values.port, secure),
        secure,
        user: values.user || null,
        password: values.password || null,
      },
    };
  }
  return null;
}

/// Mail settings saved in the app win. Otherwise the environment variables are
/// used: RESEND_API_KEY, or SMTP_HOST/SMTP_PORT/SMTP_SECURE/SMTP_USER/SMTP_PASSWORD,
/// with the sender from MAIL_FROM (or the older INVITE_FROM_EMAIL).
export function resolveMailConfig(
  stored: Partial<Record<string, string>>,
  env: Partial<Record<string, string | undefined>>
): MailConfig {
  const fromDb = build(
    stored[SETTING_KEYS.mailProvider],
    {
      from: stored[SETTING_KEYS.mailFrom],
      apiKey: stored[SETTING_KEYS.mailResendApiKey],
      host: stored[SETTING_KEYS.mailSmtpHost],
      port: stored[SETTING_KEYS.mailSmtpPort],
      secure: stored[SETTING_KEYS.mailSmtpSecure],
      user: stored[SETTING_KEYS.mailSmtpUser],
      password: stored[SETTING_KEYS.mailSmtpPassword],
    },
    "database"
  );
  if (fromDb) return fromDb;

  const envFrom = env.MAIL_FROM || env.INVITE_FROM_EMAIL;
  const envProvider = env.RESEND_API_KEY ? "resend" : env.SMTP_HOST ? "smtp" : undefined;
  const fromEnv = build(
    envProvider,
    {
      from: envFrom,
      apiKey: env.RESEND_API_KEY,
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      user: env.SMTP_USER,
      password: env.SMTP_PASSWORD,
    },
    "env"
  );
  return fromEnv ?? NONE;
}

export async function getMailConfig(): Promise<MailConfig> {
  return resolveMailConfig(await readSettings(MAIL_SETTING_KEYS), process.env);
}
