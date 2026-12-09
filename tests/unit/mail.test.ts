import nodemailer from "nodemailer";
import { describe, expect, it, vi } from "vitest";
import { resolveMailConfig } from "@/lib/mail/config";
import { createMailTransport } from "@/lib/mail";
import { ResendMailTransport } from "@/lib/mail/resend";
import { SmtpMailTransport } from "@/lib/mail/smtp";
import { parseMailSettingsInput } from "@/lib/settings/mail-settings-input";
import { SETTING_KEYS } from "@/lib/settings/store";

const message = { to: "modtager@kommune.dk", subject: "Hej", html: "<p>Hej</p>", text: "Hej" };

describe("resolveMailConfig", () => {
  it("uses settings saved in the app as a set", () => {
    const config = resolveMailConfig(
      {
        [SETTING_KEYS.mailProvider]: "smtp",
        [SETTING_KEYS.mailFrom]: "Kommunen <video@kommune.dk>",
        [SETTING_KEYS.mailSmtpHost]: "smtp.kommune.dk",
        [SETTING_KEYS.mailSmtpPort]: "25",
        [SETTING_KEYS.mailSmtpSecure]: "false",
      },
      { RESEND_API_KEY: "re_env", INVITE_FROM_EMAIL: "env@x.dk" }
    );
    expect(config).toEqual({
      source: "database",
      provider: "smtp",
      from: "Kommunen <video@kommune.dk>",
      resend: null,
      smtp: { host: "smtp.kommune.dk", port: 25, secure: false, user: null, password: null },
    });
  });

  it("falls back to the old Resend environment variables", () => {
    const config = resolveMailConfig({}, { RESEND_API_KEY: "re_env", INVITE_FROM_EMAIL: "env@x.dk" });
    expect(config).toMatchObject({ source: "env", provider: "resend", from: "env@x.dk", resend: { apiKey: "re_env" } });
  });

  it("reads SMTP from the environment, with a default port", () => {
    const config = resolveMailConfig({}, { SMTP_HOST: "mail.x.dk", SMTP_SECURE: "true", MAIL_FROM: "a@x.dk" });
    expect(config.smtp).toEqual({ host: "mail.x.dk", port: 465, secure: true, user: null, password: null });
  });

  it("is not configured without a sender", () => {
    expect(resolveMailConfig({}, { RESEND_API_KEY: "re_env" }).source).toBe("none");
    expect(createMailTransport(resolveMailConfig({}, {}))).toBeNull();
  });
});

describe("parseMailSettingsInput", () => {
  it("accepts no mail", () => {
    expect(parseMailSettingsInput({ provider: "none" })).toEqual({ ok: true, value: { provider: "none" } });
    expect(parseMailSettingsInput(undefined)).toEqual({ ok: true, value: { provider: "none" } });
  });

  it("validates the sender", () => {
    expect(parseMailSettingsInput({ provider: "resend", from: "ikke en adresse", resendApiKey: "re_x" }).ok).toBe(false);
    expect(parseMailSettingsInput({ provider: "resend", from: "Kommunen <video@kommune.dk>", resendApiKey: "re_x" }).ok).toBe(
      true
    );
  });

  it("requires a Resend key unless one is stored", () => {
    expect(parseMailSettingsInput({ provider: "resend", from: "a@x.dk" }).ok).toBe(false);
    expect(
      parseMailSettingsInput({ provider: "resend", from: "a@x.dk" }, { hasResendApiKey: true, hasSmtpPassword: false })
    ).toEqual({ ok: true, value: { provider: "resend", from: "a@x.dk", apiKey: undefined } });
  });

  it("parses SMTP with defaults and checks the port and user", () => {
    expect(parseMailSettingsInput({ provider: "smtp", from: "a@x.dk", smtpHost: "smtp.x.dk", smtpSecure: true })).toEqual({
      ok: true,
      value: { provider: "smtp", from: "a@x.dk", host: "smtp.x.dk", port: 465, secure: true, user: null, password: undefined },
    });
    expect(parseMailSettingsInput({ provider: "smtp", from: "a@x.dk", smtpHost: "smtp.x.dk", smtpPort: "99999" }).ok).toBe(false);
    expect(parseMailSettingsInput({ provider: "smtp", from: "a@x.dk", smtpHost: "bad host" }).ok).toBe(false);
    expect(parseMailSettingsInput({ provider: "smtp", from: "a@x.dk", smtpHost: "smtp.x.dk", smtpPassword: "p" }).ok).toBe(false);
  });
});

describe("ResendMailTransport", () => {
  it("posts the message to Resend", async () => {
    const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }));
    await new ResendMailTransport({ apiKey: "re_test", from: "a@x.dk" }, fetchMock as unknown as typeof fetch).send(message);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer re_test");
    expect(JSON.parse(init.body as string)).toMatchObject({ from: "a@x.dk", to: ["modtager@kommune.dk"], subject: "Hej" });
  });

  it("throws when Resend refuses", async () => {
    const fetchMock = vi.fn(async () => new Response("domain not verified", { status: 403 }));
    await expect(
      new ResendMailTransport({ apiKey: "re_test", from: "a@x.dk" }, fetchMock as unknown as typeof fetch).send(message)
    ).rejects.toThrow(/403/);
  });
});

describe("SmtpMailTransport", () => {
  it("builds the message without connecting anywhere", async () => {
    const transporter = nodemailer.createTransport({ jsonTransport: true });
    const spy = vi.spyOn(transporter, "sendMail");
    const transport = new SmtpMailTransport(
      { host: "smtp.x.dk", port: 587, secure: false, user: null, password: null, from: "Kommunen <video@kommune.dk>" },
      transporter
    );
    await transport.send(message);
    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({ from: "Kommunen <video@kommune.dk>", to: "modtager@kommune.dk", subject: "Hej" })
    );
  });
});
