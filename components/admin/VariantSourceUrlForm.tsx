"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import { parseSourceUrl, SOURCE_URL_FORMAT_HINT } from "@/lib/video/direct-url";

interface VariantSourceUrlFormProps {
  variantId: string;
}

/// Lets an editor point a version at a video hosted elsewhere (MP4/WebM file or
/// HLS playlist) instead of uploading it.
export default function VariantSourceUrlForm({ variantId }: VariantSourceUrlFormProps) {
  const router = useRouter();
  const [draft, setDraft] = useState("");

  const saveAction = useAsyncAction(
    async () => {
      // Check in the browser first for a quick answer; the server validates again.
      const parsed = parseSourceUrl(draft);
      if (!parsed.ok) throw new Error(parsed.error);
      const res = await fetch(`/api/variants/${variantId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceUrl: parsed.url }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Kunne ikke gemme linket.");
    },
    {
      onSuccess: () => {
        setDraft("");
        router.refresh();
      },
    }
  );

  return (
    <form
      className="w-full space-y-2 text-left"
      onSubmit={(e) => {
        e.preventDefault();
        void saveAction.run();
      }}
    >
      <label htmlFor={`source-url-${variantId}`} className="ml-1 block text-[10px] font-black uppercase text-gray-600">
        Link til video
      </label>
      <div className="flex flex-wrap gap-2">
        <input
          id={`source-url-${variantId}`}
          type="url"
          inputMode="url"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="https://…/video.mp4"
          disabled={saveAction.isPending}
          className="np-field min-w-[12rem] flex-1"
        />
        <button
          type="submit"
          disabled={saveAction.isPending || draft.trim().length === 0}
          className="np-btn-primary px-4 py-2.5 disabled:opacity-50"
        >
          {saveAction.isPending ? "Gemmer..." : "Brug link"}
        </button>
      </div>
      <p className="text-[11px] text-gray-500">
        {SOURCE_URL_FORMAT_HINT} Videoen hentes fra linket, når den afspilles. HLS-links kræver, at serveren tillader
        afspilning fra andre domæner (CORS).
      </p>
      {saveAction.error ? <p className="text-xs font-semibold text-red-600">{saveAction.error}</p> : null}
    </form>
  );
}
