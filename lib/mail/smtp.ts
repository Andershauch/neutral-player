import nodemailer, { type Transporter } from "nodemailer";
import type { MailMessage, MailTransport } from "@/lib/mail/types";

export interface SmtpSettings {
  host: string;
  port: number;
  /// true = TLS from the start (usually port 465); false = STARTTLS if offered (587/25).
  secure: boolean;
  user: string | null;
  password: string | null;
  from: string;
}

export class SmtpMailTransport implements MailTransport {
  readonly id = "smtp" as const;
  private readonly transporter: Transporter;

  constructor(
    private readonly settings: SmtpSettings,
    transporter?: Transporter
  ) {
    this.transporter =
      transporter ??
      nodemailer.createTransport({
        host: settings.host,
        port: settings.port,
        secure: settings.secure,
        auth: settings.user ? { user: settings.user, pass: settings.password ?? "" } : undefined,
        // Fail fast on a wrong host instead of hanging the request.
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 20_000,
      });
  }

  async send(message: MailMessage): Promise<void> {
    await this.transporter.sendMail({
      from: this.settings.from,
      to: message.to,
      subject: message.subject,
      html: message.html,
      text: message.text,
    });
  }
}
