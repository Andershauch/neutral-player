"use client";

import { useState } from "react";
import Card from "@/components/ui/Card";
import SectionHeader from "@/components/ui/SectionHeader";
import FormField from "@/components/ui/FormField";
import MailSettingsFields, { EMPTY_MAIL_FORM, type MailFormValues } from "@/components/admin/MailSettingsFields";
import type { MailSettingsView } from "@/lib/settings/mail-settings";

const SOURCE_LABEL: Record<string, string> = {
  database: "Gemt her i appen",
  env: "Fra miljøvariabler (.env)",
  none: "Ikke sat op",
};

const PROVIDER_LABEL: Record<string, string> = { resend: "Resend", smtp: "SMTP" };

function formFromView(view: MailSettingsView): MailFormValues {
  if (view.source !== "database" || !view.provider) return EMPTY_MAIL_FORM;
  return {
    ...EMPTY_MAIL_FORM,
    provider: view.provider,
    from: view.from ?? "",
    smtpHost: view.smtp?.host ?? "",
    smtpPort: view.smtp ? String(view.smtp.port) : "",
    smtpSecure: view.smtp?.secure ?? false,
    smtpUser: view.smtp?.user ?? "",
  };
}

export default function MailSettingsCard({ initial, adminEmail }: { initial: MailSettingsView; adminEmail: string }) {
  const [view, setView] = useState(initial);
  const [form, setForm] = useState<MailFormValues>(() => formFromView(initial));
  const [testTo, setTestTo] = useState(adminEmail);
  const [busy, setBusy] = useState<"save" | "test" | "reset" | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const run = async (kind: "save" | "test" | "reset", url: string, init: RequestInit) => {
    setBusy(kind);
    setMessage(null);
    try {
      const res = await fetch(url, init);
      const data = (await res.json().catch(() => ({}))) as Partial<MailSettingsView> & { error?: string; to?: string };
      if (!res.ok) {
        setMessage({ tone: "error", text: data.error || "Noget gik galt." });
        return;
      }
      if (kind === "test") {
        setMessage({ tone: "success", text: `Testmailen er sendt til ${data.to}.` });
        return;
      }
      const next = data as MailSettingsView;
      setView(next);
      setForm(formFromView(next));
      setMessage({
        tone: "success",
        text: kind === "save" ? "Mailindstillingerne er gemt." : "De gemte mailindstillinger er fjernet.",
      });
    } catch {
      setMessage({ tone: "error", text: "Noget gik galt. Prøv igen." });
    } finally {
      setBusy(null);
    }
  };

  const storedHere = view.source === "database";

  return (
    <Card>
      <SectionHeader
        kicker="Mail"
        kickerClassName="text-blue-600"
        title="Mail (valgfrit)"
        description="Bruges til at sende invitationer. Uden mail virker alt andet: invitationer giver et link, du selv kopierer og sender."
      />

      <dl className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="np-section-card-muted">
          <dt className="np-kicker">Status</dt>
          <dd className="mt-1 text-sm font-semibold text-gray-900">{SOURCE_LABEL[view.source]}</dd>
        </div>
        <div className="np-section-card-muted">
          <dt className="np-kicker">Udbyder</dt>
          <dd className="mt-1 text-sm font-semibold text-gray-900">{view.provider ? PROVIDER_LABEL[view.provider] : "–"}</dd>
        </div>
        <div className="np-section-card-muted">
          <dt className="np-kicker">Afsender</dt>
          <dd className="mt-1 break-all text-sm font-semibold text-gray-900">{view.from ?? "–"}</dd>
        </div>
      </dl>

      <form
        className="mt-5 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void run("save", "/api/settings/mail", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(form),
          });
        }}
      >
        <MailSettingsFields
          values={form}
          onChange={setForm}
          disabled={busy !== null}
          storedSecrets={{
            resendApiKey: storedHere && Boolean(view.resend?.apiKeySet),
            smtpPassword: storedHere && Boolean(view.smtp?.passwordSet),
          }}
        />
        <div className="flex flex-col gap-3 sm:flex-row">
          <button type="submit" disabled={busy !== null} className="np-btn-primary px-5 py-3 disabled:opacity-50">
            {busy === "save" ? "Gemmer..." : "Gem mailindstillinger"}
          </button>
          {storedHere && (
            <button
              type="button"
              onClick={() => void run("reset", "/api/settings/mail", { method: "DELETE" })}
              disabled={busy !== null}
              className="np-btn-ghost px-5 py-3 disabled:opacity-50"
            >
              {busy === "reset" ? "Fjerner..." : "Fjern gemte mailindstillinger"}
            </button>
          )}
        </div>
      </form>

      {view.source !== "none" && (
        <div className="mt-5 space-y-3 border-t border-gray-100 pt-5">
          <FormField label="Send testmail til" value={testTo} onChange={setTestTo} disabled={busy !== null} />
          <button
            type="button"
            onClick={() =>
              void run("test", "/api/settings/mail/test", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ to: testTo }),
              })
            }
            disabled={busy !== null}
            className="np-btn-ghost px-5 py-3 disabled:opacity-50"
          >
            {busy === "test" ? "Sender..." : "Send testmail"}
          </button>
        </div>
      )}

      {message && (
        <div className={`mt-4 np-status-banner np-status-banner-${message.tone === "success" ? "success" : "error"}`}>
          {message.text}
        </div>
      )}
    </Card>
  );
}
