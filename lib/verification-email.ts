import { sendMail, type MailSendResult } from "@/lib/mail";

interface SendVerificationEmailInput {
  to: string;
  verifyUrl: string;
  name?: string | null;
}

export async function sendVerificationEmail(
  input: SendVerificationEmailInput
): Promise<MailSendResult> {
  const subject = "Bekræft din email";
  const greeting = input.name ? `Hej ${escapeHtml(input.name)},` : "Hej,";
  const html = [
    "<div style='font-family:Arial,sans-serif;line-height:1.5;color:#111'>",
    `<p>${greeting}</p>`,
    "<p>Klik på knappen herunder for at bekræfte din email og fortsætte setup.</p>",
    `<p><a href='${input.verifyUrl}' style='display:inline-block;padding:10px 16px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px'>Bekræft email</a></p>`,
    `<p>Eller brug dette link:<br /><a href='${input.verifyUrl}'>${input.verifyUrl}</a></p>`,
    "</div>",
  ].join("");

  const text = [
    "Bekræft din email for at fortsætte setup.",
    `Bekræft email: ${input.verifyUrl}`,
  ].join("\n");

  return sendMail({ to: input.to, subject, html, text });
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
