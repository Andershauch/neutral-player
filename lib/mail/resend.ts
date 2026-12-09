import type { MailMessage, MailTransport } from "@/lib/mail/types";

export interface ResendSettings {
  apiKey: string;
  from: string;
}

export class ResendMailTransport implements MailTransport {
  readonly id = "resend" as const;

  constructor(
    private readonly settings: ResendSettings,
    private readonly fetchImpl: typeof fetch = fetch
  ) {}

  async send(message: MailMessage): Promise<void> {
    const res = await this.fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.settings.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: this.settings.from,
        to: [message.to],
        subject: message.subject,
        html: message.html,
        text: message.text,
      }),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(`Resend svarede ${res.status}${detail ? `: ${detail.slice(0, 300)}` : ""}`);
    }
  }
}
