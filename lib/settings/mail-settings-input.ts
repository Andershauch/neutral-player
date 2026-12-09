/// Pure parsing of the mail settings form (used by the settings API and /setup).
/// Secrets are write-only: an empty secret means "keep what is stored".

export type MailSettingsInput =
  | { provider: "none" }
  | { provider: "resend"; from: string; apiKey?: string }
  | {
      provider: "smtp";
      from: string;
      host: string;
      port: number;
      secure: boolean;
      user: string | null;
      password?: string;
    };

export type MailSettingsParse = { ok: true; value: MailSettingsInput } | { ok: false; error: string };

const MAX_LENGTH = 500;
// "Navn <adresse@domæne.dk>" or a bare address.
const FROM_PATTERN = /^(?:[^<>@\r\n]*<\s*[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+\s*>|[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+)$/;
const HOST_PATTERN = /^[a-zA-Z0-9.-]+$/;

function readString(body: Record<string, unknown>, key: string): string {
  const value = body[key];
  return typeof value === "string" ? value.trim() : "";
}

export function parseMailSettingsInput(
  raw: unknown,
  stored: { hasResendApiKey: boolean; hasSmtpPassword: boolean } = { hasResendApiKey: false, hasSmtpPassword: false }
): MailSettingsParse {
  const body = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const provider = readString(body, "provider") || "none";
  if (provider === "none") return { ok: true, value: { provider: "none" } };
  if (provider !== "resend" && provider !== "smtp") {
    return { ok: false, error: "Vælg Resend, SMTP eller ingen mail." };
  }

  const fields = ["from", "resendApiKey", "smtpHost", "smtpPort", "smtpUser", "smtpPassword"].map((key) =>
    readString(body, key)
  );
  if (fields.some((value) => value.length > MAX_LENGTH)) {
    return { ok: false, error: "En af værdierne er for lang." };
  }
  const [from, resendApiKey, smtpHost, smtpPort, smtpUser, smtpPassword] = fields;

  if (!FROM_PATTERN.test(from)) {
    return { ok: false, error: "Angiv en afsenderadresse, fx Kommunen <video@kommune.dk>." };
  }

  if (provider === "resend") {
    if (!resendApiKey && !stored.hasResendApiKey) {
      return { ok: false, error: "Angiv Resend API-nøglen." };
    }
    return { ok: true, value: { provider: "resend", from, apiKey: resendApiKey || undefined } };
  }

  if (!smtpHost || !HOST_PATTERN.test(smtpHost)) {
    return { ok: false, error: "Angiv SMTP-serverens adresse, fx smtp.kommune.dk." };
  }
  const secure = body.smtpSecure === true || body.smtpSecure === "true";
  let port = secure ? 465 : 587;
  if (smtpPort) {
    const parsed = Number(smtpPort);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
      return { ok: false, error: "Porten skal være et tal mellem 1 og 65535." };
    }
    port = parsed;
  }
  if (smtpPassword && !smtpUser) {
    return { ok: false, error: "Angiv også brugernavnet til SMTP." };
  }
  return {
    ok: true,
    value: {
      provider: "smtp",
      from,
      host: smtpHost,
      port,
      secure,
      user: smtpUser || null,
      password: smtpPassword || undefined,
    },
  };
}
