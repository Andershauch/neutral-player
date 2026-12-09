"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Card from "@/components/ui/Card";
import SectionHeader from "@/components/ui/SectionHeader";

/// White-label: the product name is hidden unless the admin chooses to show it.
export default function ProductNameCard({ initial }: { initial: boolean }) {
  const router = useRouter();
  const [checked, setChecked] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const save = async (next: boolean) => {
    // Show the new state at once; put it back if saving fails.
    setChecked(next);
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/settings/branding", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ showProductName: next }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setChecked(!next);
        setMessage({ tone: "error", text: data.error || "Noget gik galt." });
        return;
      }
      setMessage({ tone: "success", text: "Gemt." });
      router.refresh();
    } catch {
      setChecked(!next);
      setMessage({ tone: "error", text: "Noget gik galt. Prøv igen." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <SectionHeader
        kicker="Branding"
        kickerClassName="text-blue-600"
        title="Produktnavn"
        description="Login-sider, sidetitler, faneikonet og afspilleren bruger organisationens navn og farver. Farver og afspillerens udseende sættes under Profil → Branding."
      />
      <label className="mt-4 flex items-start gap-3 rounded-2xl border border-gray-200 bg-white p-4">
        <input
          type="checkbox"
          checked={checked}
          disabled={busy}
          onChange={(e) => void save(e.target.checked)}
          className="mt-1 h-4 w-4"
        />
        <span className="space-y-1">
          <span className="block text-sm font-bold text-gray-900">Vis &quot;Drevet af Neutralplayer&quot;</span>
          <span className="block text-xs text-gray-600">
            En lille linje nederst på login- og invitationssiderne. Slået fra som standard.
          </span>
        </span>
      </label>
      {message && (
        <div className={`mt-4 np-status-banner np-status-banner-${message.tone === "success" ? "success" : "error"}`}>
          {message.text}
        </div>
      )}
    </Card>
  );
}
