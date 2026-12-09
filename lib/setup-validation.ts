import { parseVideoSettingsInput, type VideoSettingsInput } from "@/lib/settings/video-settings-input";
import { parseMailSettingsInput, type MailSettingsInput } from "@/lib/settings/mail-settings-input";

/// Pure setup/account validation, shared by the server routes and the client forms.
export const MIN_PASSWORD_LENGTH = 8;

export interface SetupInput {
  organizationName: string;
  email: string;
  password: string;
  /// Optional video provider credentials; can also be entered later under Indstillinger.
  video: VideoSettingsInput;
  /// Optional mail settings; "none" when the section was left empty.
  mail: MailSettingsInput;
}

export type SetupValidation =
  | { ok: true; value: SetupInput }
  | { ok: false; error: string };

export function validateSetupInput(raw: unknown): SetupValidation {
  const body = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const organizationName = typeof body.organizationName === "string" ? body.organizationName.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (organizationName.length < 2) {
    return { ok: false, error: "Organisationens navn skal være mindst 2 tegn." };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: "Skriv en gyldig email." };
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { ok: false, error: `Adgangskoden skal være mindst ${MIN_PASSWORD_LENGTH} tegn.` };
  }

  const video = parseVideoSettingsInput({
    tokenId: body.muxTokenId,
    tokenSecret: body.muxTokenSecret,
    webhookSecret: body.muxWebhookSecret,
  });
  if (!video.ok) {
    return { ok: false, error: video.error };
  }

  const mail = parseMailSettingsInput(body.mail);
  if (!mail.ok) {
    return { ok: false, error: mail.error };
  }

  return {
    ok: true,
    value: { organizationName: organizationName.slice(0, 80), email, password, video: video.value, mail: mail.value },
  };
}
