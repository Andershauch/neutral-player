import { getMailConfig, type MailConfig } from "@/lib/mail/config";
import { ResendMailTransport } from "@/lib/mail/resend";
import { SmtpMailTransport } from "@/lib/mail/smtp";
import type { MailMessage, MailSendResult, MailTransport } from "@/lib/mail/types";

export * from "@/lib/mail/types";

export function createMailTransport(config: MailConfig): MailTransport | null {
  if (!config.from) return null;
  if (config.provider === "resend" && config.resend) {
    return new ResendMailTransport({ apiKey: config.resend.apiKey, from: config.from });
  }
  if (config.provider === "smtp" && config.smtp) {
    return new SmtpMailTransport({ ...config.smtp, from: config.from });
  }
  return null;
}

/// Settings are read per call, so changes on the settings page apply at once.
export async function findMailTransport(): Promise<MailTransport | null> {
  return createMailTransport(await getMailConfig());
}

/// Sends a message if mail is set up. Never throws: callers fall back to
/// showing a link when the result is not `sent`.
export async function sendMail(message: MailMessage): Promise<MailSendResult> {
  const transport = await findMailTransport();
  if (!transport) return { sent: false, reason: "not-configured" };
  try {
    await transport.send(message);
    return { sent: true };
  } catch (error) {
    console.warn(
      JSON.stringify({
        level: "warn",
        message: "Mail could not be sent.",
        provider: transport.id,
        error: error instanceof Error ? error.message : String(error),
      })
    );
    return { sent: false, reason: "provider-error" };
  }
}
