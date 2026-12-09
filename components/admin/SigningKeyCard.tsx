"use client";

import { useState } from "react";
import Card from "@/components/ui/Card";
import SectionHeader from "@/components/ui/SectionHeader";
import FormField from "@/components/ui/FormField";
import type { VideoSettingsView } from "@/lib/settings/video-settings";

const SOURCE_LABEL: Record<string, string> = {
  database: "Gemt her i appen",
  env: "Fra miljøvariabel (.env)",
  none: "Ikke sat",
};

type SigningKeyView = VideoSettingsView["signingKey"];

/// The Mux signing key used for short-lived, signed playback in internal projects.
export default function SigningKeyCard({ initial, muxConfigured }: { initial: SigningKeyView; muxConfigured: boolean }) {
  const [view, setView] = useState(initial);
  const [keyId, setKeyId] = useState("");
  const [privateKey, setPrivateKey] = useState("");
  const [busy, setBusy] = useState<"create" | "save" | "remove" | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const call = async (kind: "create" | "save" | "remove", init: RequestInit, successText: string) => {
    setBusy(kind);
    setMessage(null);
    try {
      const res = await fetch("/api/settings/video/signing-key", init);
      const data = (await res.json().catch(() => ({}))) as Partial<VideoSettingsView> & { error?: string };
      if (!res.ok || !data.signingKey) {
        setMessage({ tone: "error", text: data.error || "Noget gik galt." });
        return;
      }
      setView(data.signingKey);
      setKeyId("");
      setPrivateKey("");
      setMessage({ tone: "success", text: successText });
    } catch {
      setMessage({ tone: "error", text: "Noget gik galt. Prøv igen." });
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card>
      <SectionHeader
        kicker="Interne videoer"
        kickerClassName="text-blue-600"
        title="Signeringsnøgle til Mux"
        description="Projekter, der er markeret som interne, afspiller uploadede videoer via kortlivede, signerede links. Det kræver en signeringsnøgle fra Mux. Videoer, der bruger et link, kræver ingen nøgle."
      />

      <dl className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="np-section-card-muted">
          <dt className="np-kicker">Status</dt>
          <dd className="mt-1 text-sm font-semibold text-gray-900">{SOURCE_LABEL[view.source]}</dd>
        </div>
        <div className="np-section-card-muted">
          <dt className="np-kicker">Nøgle-ID</dt>
          <dd className="mt-1 break-all text-sm font-semibold text-gray-900">{view.keyId ?? "–"}</dd>
        </div>
      </dl>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          onClick={() => void call("create", { method: "POST" }, "Signeringsnøglen er oprettet hos Mux og gemt.")}
          disabled={busy !== null || !muxConfigured}
          className="np-btn-primary px-5 py-3 disabled:opacity-50"
        >
          {busy === "create" ? "Opretter..." : "Opret nøgle automatisk"}
        </button>
        {view.source === "database" && (
          <button
            type="button"
            onClick={() => void call("remove", { method: "DELETE" }, "Den gemte signeringsnøgle er fjernet.")}
            disabled={busy !== null}
            className="np-btn-ghost px-5 py-3 disabled:opacity-50"
          >
            {busy === "remove" ? "Fjerner..." : "Fjern gemt nøgle"}
          </button>
        )}
      </div>
      {!muxConfigured ? <p className="mt-2 text-xs text-gray-500">Angiv Mux-nøgler ovenfor først.</p> : null}

      <form
        className="mt-5 space-y-4 border-t border-gray-100 pt-5"
        onSubmit={(e) => {
          e.preventDefault();
          void call(
            "save",
            { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ keyId, privateKey }) },
            "Signeringsnøglen er gemt."
          );
        }}
      >
        <p className="text-sm text-gray-600">
          Eller indsæt en nøgle, du selv har oprettet i Mux (Settings → Signing Keys). Det er nødvendigt, hvis Mux-tokenet
          ikke har rettigheden System.
        </p>
        <FormField label="Nøgle-ID" value={keyId} onChange={setKeyId} disabled={busy !== null} />
        <FormField
          label="Privat nøgle (base64, som Mux viser den)"
          type="textarea"
          rows={4}
          value={privateKey}
          onChange={setPrivateKey}
          disabled={busy !== null}
        />
        <button
          type="submit"
          disabled={busy !== null || !keyId.trim() || !privateKey.trim()}
          className="np-btn-ghost px-5 py-3 disabled:opacity-50"
        >
          {busy === "save" ? "Gemmer..." : "Gem nøgle"}
        </button>
      </form>

      {message && (
        <div className={`mt-4 np-status-banner np-status-banner-${message.tone === "success" ? "success" : "error"}`}>
          {message.text}
        </div>
      )}
    </Card>
  );
}
