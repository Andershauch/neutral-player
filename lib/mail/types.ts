/// Mail is optional in the standalone edition. Without a configured transport
/// the app still works: mail-based flows (invitations) fall back to a link the
/// admin copies and sends some other way.

export type MailProviderId = "resend" | "smtp";

export interface MailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface MailTransport {
  readonly id: MailProviderId;
  /// Throws when the provider refuses the message.
  send(message: MailMessage): Promise<void>;
}

export interface MailSendResult {
  sent: boolean;
  /// Set when `sent` is false.
  reason?: "not-configured" | "provider-error";
}
