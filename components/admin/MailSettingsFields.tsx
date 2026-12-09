"use client";

import FormField from "@/components/ui/FormField";

/// Mail form fields shared by the settings page and the setup guide. The values
/// map one-to-one to parseMailSettingsInput (lib/settings/mail-settings-input.ts).
export interface MailFormValues {
  provider: "none" | "resend" | "smtp";
  from: string;
  resendApiKey: string;
  smtpHost: string;
  smtpPort: string;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPassword: string;
}

export const EMPTY_MAIL_FORM: MailFormValues = {
  provider: "none",
  from: "",
  resendApiKey: "",
  smtpHost: "",
  smtpPort: "",
  smtpSecure: false,
  smtpUser: "",
  smtpPassword: "",
};

interface MailSettingsFieldsProps {
  values: MailFormValues;
  onChange: (values: MailFormValues) => void;
  disabled?: boolean;
  /// Placeholders that tell the admin a secret is already stored.
  storedSecrets?: { resendApiKey: boolean; smtpPassword: boolean };
}

export default function MailSettingsFields({ values, onChange, disabled, storedSecrets }: MailSettingsFieldsProps) {
  const set = <K extends keyof MailFormValues>(key: K, value: MailFormValues[K]) => onChange({ ...values, [key]: value });
  const keepHint = "Gemt. Skriv en ny for at skifte.";

  return (
    <div className="space-y-4">
      <FormField
        label="Mailudbyder"
        type="select"
        value={values.provider}
        onChange={(value) => set("provider", value as MailFormValues["provider"])}
        options={[
          { value: "none", label: "Ingen mail" },
          { value: "smtp", label: "SMTP (egen mailserver)" },
          { value: "resend", label: "Resend" },
        ]}
        disabled={disabled}
      />

      {values.provider !== "none" && (
        <FormField
          label="Afsender"
          value={values.from}
          onChange={(value) => set("from", value)}
          placeholder="Kommunen <video@kommune.dk>"
          disabled={disabled}
        />
      )}

      {values.provider === "resend" && (
        <FormField
          label="Resend API-nøgle"
          type="password"
          value={values.resendApiKey}
          onChange={(value) => set("resendApiKey", value)}
          placeholder={storedSecrets?.resendApiKey ? keepHint : "re_…"}
          disabled={disabled}
        />
      )}

      {values.provider === "smtp" && (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <FormField
              label="SMTP-server"
              className="md:col-span-2"
              value={values.smtpHost}
              onChange={(value) => set("smtpHost", value)}
              placeholder="smtp.kommune.dk"
              disabled={disabled}
            />
            <FormField
              label="Port"
              value={values.smtpPort}
              onChange={(value) => set("smtpPort", value)}
              placeholder={values.smtpSecure ? "465" : "587"}
              disabled={disabled}
            />
          </div>
          <label className="flex items-center gap-3 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={values.smtpSecure}
              onChange={(e) => set("smtpSecure", e.target.checked)}
              disabled={disabled}
              className="h-4 w-4"
            />
            Brug TLS fra start (typisk port 465). Ellers bruges STARTTLS, hvis serveren tilbyder det.
          </label>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <FormField
              label="Brugernavn (valgfrit)"
              value={values.smtpUser}
              onChange={(value) => set("smtpUser", value)}
              disabled={disabled}
            />
            <FormField
              label="Adgangskode (valgfri)"
              type="password"
              value={values.smtpPassword}
              onChange={(value) => set("smtpPassword", value)}
              placeholder={storedSecrets?.smtpPassword ? keepHint : ""}
              disabled={disabled}
            />
          </div>
        </>
      )}
    </div>
  );
}
