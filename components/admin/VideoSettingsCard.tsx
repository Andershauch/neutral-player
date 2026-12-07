"use client";

import { useEffect, useState } from "react";
import Card from "@/components/ui/Card";
import SectionHeader from "@/components/ui/SectionHeader";
import FormField from "@/components/ui/FormField";
import type { VideoSettingsView } from "@/lib/settings/video-settings";

const SOURCE_LABEL: Record<string, string> = {
  database: "Gemt her i appen",
  env: "Fra miljøvariabel (.env)",
  none: "Ikke sat",
};

export default function VideoSettingsCard({ initial }: { initial: VideoSettingsView }) {
  const [view, setView] = useState(initial);
  const [tokenId, setTokenId] = useState(initial.tokenId.source === "database" ? initial.tokenId.value ?? "" : "");
  const [tokenSecret, setTokenSecret] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [busy, setBusy] = useState<"save" | "test" | "reset" | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [webhookUrl, setWebhookUrl] = useState("/api/webhooks/mux");

  useEffect(() => {
    setWebhookUrl(`${window.location.origin}/api/webhooks/mux`);
  }, []);

  const call = async (kind: "save" | "test" | "reset", init: RequestInit) => {
    setBusy(kind);
    setMessage(null);
    try {
      const res = await fetch("/api/settings/video", init);
      const data = (await res.json().catch(() => ({}))) as Partial<VideoSettingsView> & { error?: string; ok?: boolean };
      if (!res.ok) {
        setMessage({ tone: "error", text: data.error || "Noget gik galt." });
        return;
      }
      if (kind === "test") {
        setMessage({ tone: "success", text: "Forbindelsen til Mux virker." });
        return;
      }
      const next = data as VideoSettingsView;
      setView(next);
      setTokenId(next.tokenId.source === "database" ? next.tokenId.value ?? "" : "");
      setTokenSecret("");
      setWebhookSecret("");
      setMessage({ tone: "success", text: kind === "save" ? "Indstillingerne er gemt." : "De gemte nøgler er fjernet." });
    } catch {
      setMessage({ tone: "error", text: "Noget gik galt. Prøv igen." });
    } finally {
      setBusy(null);
    }
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    void call("save", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tokenId, tokenSecret, webhookSecret }),
    });
  };

  const hasStored =
    view.tokenId.source === "database" || view.tokenSecret.source === "database" || view.webhookSecret.source === "database";

  return (
    <Card>
      <SectionHeader
        kicker="Video"
        kickerClassName="text-blue-600"
        title="Videoudbyder: Mux"
        description="Nøglerne bruges til upload, afspilning og undertekster. Felter til hemmelige nøgler vises altid tomme; lad dem stå tomme for at beholde den gemte værdi."
      />

      <dl className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        {[
          { label: "Token ID", source: view.tokenId.source },
          { label: "Token secret", source: view.tokenSecret.source },
          { label: "Webhook secret", source: view.webhookSecret.source },
        ].map((item) => (
          <div key={item.label} className="np-section-card-muted">
            <dt className="np-kicker">{item.label}</dt>
            <dd className="mt-1 text-sm font-semibold text-gray-900">{SOURCE_LABEL[item.source]}</dd>
          </div>
        ))}
      </dl>

      <form className="mt-5 space-y-4" onSubmit={save}>
        <FormField label="Mux token ID" value={tokenId} onChange={setTokenId} disabled={busy !== null} />
        <FormField
          label="Mux token secret"
          type="password"
          value={tokenSecret}
          onChange={setTokenSecret}
          placeholder={view.tokenSecret.source === "database" ? "Gemt. Skriv en ny for at skifte." : ""}
          disabled={busy !== null}
        />
        <FormField
          label="Mux webhook signing secret (valgfri)"
          type="password"
          value={webhookSecret}
          onChange={setWebhookSecret}
          placeholder={view.webhookSecret.source === "database" ? "Gemt. Skriv en ny for at skifte." : ""}
          hint={`Opret en webhook i Mux, der peger på ${webhookUrl}. Uden den henter appen selv status fra Mux.`}
          disabled={busy !== null}
        />

        {message && (
          <div className={`np-status-banner np-status-banner-${message.tone === "success" ? "success" : "error"}`}>
            {message.text}
          </div>
        )}

        <div className="flex flex-col gap-3 sm:flex-row">
          <button type="submit" disabled={busy !== null} className="np-btn-primary px-5 py-3 disabled:opacity-50">
            {busy === "save" ? "Gemmer..." : "Gem"}
          </button>
          <button
            type="button"
            onClick={() => void call("test", { method: "POST" })}
            disabled={busy !== null}
            className="np-btn-ghost px-5 py-3 disabled:opacity-50"
          >
            {busy === "test" ? "Tester..." : "Test forbindelsen"}
          </button>
          {hasStored && (
            <button
              type="button"
              onClick={() => void call("reset", { method: "DELETE" })}
              disabled={busy !== null}
              className="np-btn-ghost px-5 py-3 disabled:opacity-50"
            >
              {busy === "reset" ? "Fjerner..." : "Fjern gemte nøgler"}
            </button>
          )}
        </div>
      </form>
    </Card>
  );
}
